import type { RetryQueueEntry } from "./types";
import { retryQueueStore, nextEntryId } from "./seedData";

export const MAX_ATTEMPTS = 5;
const BASE_BACKOFF_MS = 30_000;

export class RetryQueueEntryNotFoundError extends Error {}
export class RetryQueueEntryTerminalError extends Error {}

export type Deliver = (url: string, payload: Record<string, unknown>) => Promise<{ ok: boolean }>;

const defaultDeliver: Deliver = async (url, payload) => {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return { ok: res.ok };
};

function backoffMs(attempts: number): number {
  return BASE_BACKOFF_MS * 2 ** (attempts - 1);
}

export function enqueue(
  webhookUrl: string,
  eventType: string,
  payload: Record<string, unknown>
): RetryQueueEntry {
  const entry: RetryQueueEntry = {
    id: nextEntryId(),
    webhook_url: webhookUrl,
    event_type: eventType,
    payload,
    status: "queued",
    attempts: 0,
    last_error: null,
    next_attempt_at: new Date().toISOString(),
  };
  retryQueueStore.set(entry.id, entry);
  return entry;
}

export function getEntry(id: string): RetryQueueEntry {
  const entry = retryQueueStore.get(id);
  if (!entry) {
    throw new RetryQueueEntryNotFoundError(`retry queue entry '${id}' not found`);
  }
  return entry;
}

export async function attemptDelivery(
  id: string,
  deliver: Deliver = defaultDeliver,
  now: () => Date = () => new Date()
): Promise<RetryQueueEntry> {
  const entry = getEntry(id);

  if (entry.status !== "queued") {
    throw new RetryQueueEntryTerminalError(
      `retry queue entry '${id}' is already '${entry.status}'`
    );
  }

  entry.attempts += 1;

  try {
    const { ok } = await deliver(entry.webhook_url, entry.payload);
    if (!ok) {
      throw new Error(`endpoint returned a non-2xx response`);
    }
    entry.status = "delivered";
    entry.last_error = null;
    entry.next_attempt_at = null;
  } catch (err) {
    entry.last_error = err instanceof Error ? err.message : "delivery failed";
    if (entry.attempts >= MAX_ATTEMPTS) {
      entry.status = "failed";
      entry.next_attempt_at = null;
    } else {
      entry.next_attempt_at = new Date(
        now().getTime() + backoffMs(entry.attempts)
      ).toISOString();
    }
  }

  retryQueueStore.set(id, entry);
  return entry;
}
