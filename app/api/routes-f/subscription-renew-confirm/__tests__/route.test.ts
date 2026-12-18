/**
 * @jest-environment node
 */
jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));
jest.mock("@/lib/idempotency/execute", () => ({
  ...jest.requireActual("@/lib/idempotency/execute"),
  executeIdempotent: jest.fn(
    (_req: unknown, _opts: unknown, op: (ctx: unknown) => unknown) =>
      op({ idempotencyRef: "ref-renew", recovered: false })
  ),
}));
// Only the in-memory store is needed from the sibling route.
jest.mock("../../subscriptions/route", () => ({ subscriptions: new Map() }));

import { NextRequest } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { subscriptions } from "../../subscriptions/route";
import { POST } from "../route";

const SUBSCRIPTION_ID = "a1b2c3d4-0000-4000-8000-000000000001";
const SUBSCRIBER_ID = "a1b2c3d4-0000-4000-8000-000000000002";

describe("POST /api/routes-f/subscription-renew-confirm", () => {
  it("409 — does not reactivate a cancelled subscription", async () => {
    (verifySession as jest.Mock).mockResolvedValue({
      ok: true,
      userId: SUBSCRIBER_ID,
    });
    const cancelled = {
      subscription_id: SUBSCRIPTION_ID,
      subscriber_id: SUBSCRIBER_ID,
      creator_id: "a1b2c3d4-0000-4000-8000-000000000003",
      tier_id: "basic",
      payment_tx_hash: "tx_original",
      asset: "USDC" as const,
      started_at: "2026-01-01T00:00:00.000Z",
      expires_at: "2026-01-31T00:00:00.000Z",
      status: "cancelled" as const,
      renewal_count: 0,
    };
    subscriptions.set(SUBSCRIPTION_ID, { ...cancelled });

    const res = await POST(
      new NextRequest(
        "http://localhost/api/routes-f/subscription-renew-confirm",
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "Idempotency-Key": "renew-key-0001",
          },
          body: JSON.stringify({
            subscription_id: SUBSCRIPTION_ID,
            payment_tx_hash: "tx_renewal",
          }),
        }
      )
    );

    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe(
      "Subscription was already renewed or cancelled"
    );
    expect([...subscriptions.values()]).toEqual([cancelled]);
  });
});
