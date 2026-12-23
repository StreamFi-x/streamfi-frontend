import type { PaymentRetryState } from "./types";

export const MAX_RETRY_ATTEMPTS = 3;
const BACKOFF_MS = [1000 * 60 * 60, 1000 * 60 * 60 * 6, 1000 * 60 * 60 * 24]; // 1h, 6h, 24h

/** In-memory store keyed by subscription_id. Exported so tests can reset between runs. */
export const retryStates = new Map<string, PaymentRetryState>();

export function resetStore(): void {
  retryStates.clear();
}

export function getRetryState(subscriptionId: string): PaymentRetryState | undefined {
  return retryStates.get(subscriptionId);
}

/**
 * Records a new failed-payment retry attempt for a subscription and
 * schedules the next one with exponential backoff, up to MAX_RETRY_ATTEMPTS.
 * Returns the updated state.
 */
export function recordRetryAttempt(
  subscriptionId: string,
  now: number = Date.now()
): PaymentRetryState {
  const existing = retryStates.get(subscriptionId);
  const attempts = (existing?.attempts ?? 0) + 1;
  const exhausted = attempts >= MAX_RETRY_ATTEMPTS;
  const nextRetryAt = exhausted
    ? null
    : new Date(now + BACKOFF_MS[Math.min(attempts - 1, BACKOFF_MS.length - 1)]).toISOString();

  const state: PaymentRetryState = {
    subscription_id: subscriptionId,
    attempts,
    last_attempted_at: new Date(now).toISOString(),
    next_retry_at: nextRetryAt,
    exhausted,
  };
  retryStates.set(subscriptionId, state);
  return state;
}

/** Clears retry state for a subscription, e.g. once a retry succeeds. */
export function clearRetryState(subscriptionId: string): void {
  retryStates.delete(subscriptionId);
}
