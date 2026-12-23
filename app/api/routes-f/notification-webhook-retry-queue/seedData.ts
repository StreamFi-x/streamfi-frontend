import type { RetryQueueEntry } from "./types";

export const retryQueueStore = new Map<string, RetryQueueEntry>([
  [
    "queue_seeded_1",
    {
      id: "queue_seeded_1",
      webhook_url: "https://example.com/hooks/already-failed",
      event_type: "tip.received",
      payload: { amount: 5 },
      status: "failed",
      attempts: 5,
      last_error: "exhausted retries",
      next_attempt_at: null,
    },
  ],
]);

let nextEntryNumber = 1;

export function nextEntryId(): string {
  return `queue_${nextEntryNumber++}`;
}
