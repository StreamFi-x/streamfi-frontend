/**
 * @jest-environment node
 */
jest.mock("@vercel/postgres", () => ({ sql: jest.fn() }));

import { createLiveFanoutJob } from "../definitions/live-fanout";
import type { SqlExecutor } from "@/lib/db/executor";

type WriteNotification = typeof import("@/lib/notifications").writeNotification;
type ShouldSend = typeof import("@/lib/notifications/preferences").shouldSendInAppNotification;

describe("live-fanout", () => {
  const creatorId = "11111111-1111-4111-8111-111111111111";
  const followerIds = [
    "22222222-2222-4222-8222-222222222222",
    "33333333-3333-4333-8333-333333333333",
  ];

  it("scopes each follower's idempotency key to that recipient", async () => {
    const executor = jest.fn(async (text: string) => {
      if (text.includes("SELECT id, username FROM users")) {
        return { rows: [{ id: creatorId, username: "alice" }] };
      }
      if (text.includes("SELECT id, status, last_processed_follower_id")) {
        return {
          rows: [
            {
              id: "fanout-1",
              status: "pending",
              last_processed_follower_id: null,
              notified_count: 0,
            },
          ],
        };
      }
      if (text.includes("SELECT follower_id")) {
        return { rows: followerIds.map(id => ({ follower_id: id })) };
      }
      return { rows: [] };
    });
    const writeNotification = jest.fn().mockResolvedValue(undefined);
    const shouldSend = jest.fn().mockResolvedValue(true);
    const job = createLiveFanoutJob({
      executor: executor as unknown as SqlExecutor,
      writeNotification: writeNotification as unknown as WriteNotification,
      shouldSendInAppNotification: shouldSend as unknown as ShouldSend,
      sleep: async () => {},
    });

    const result = await job.run({
      payload: { creatorId, streamSessionId: null },
      delivery: { messageId: null, attempt: 0, trigger: "manual" },
      runId: "run-1",
      dispatch: jest.fn(),
    });

    expect(result).toEqual({
      status: "succeeded",
      metrics: { batch_size: 2, notified: 2, continued: 0 },
    });
    const keys = writeNotification.mock.calls.map(
      call => (call[5] as { idempotencyKey: string }).idempotencyKey
    );
    expect(keys).toHaveLength(2);
    expect(new Set(keys).size).toBe(2);
    followerIds.forEach((followerId, index) => {
      expect(writeNotification.mock.calls[index][0]).toBe(followerId);
      expect(keys[index]).toMatch(
        new RegExp(`^live-fanout:${creatorId}:\\d{4}-\\d{2}-\\d{2}:${followerId}$`)
      );
    });
  });
});
