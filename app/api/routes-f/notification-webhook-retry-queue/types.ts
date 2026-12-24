export type RetryQueueStatus = "queued" | "delivered" | "failed";

export interface RetryQueueEntry {
  id: string;
  webhook_url: string;
  event_type: string;
  payload: Record<string, unknown>;
  status: RetryQueueStatus;
  attempts: number;
  last_error: string | null;
  next_attempt_at: string | null;
}

export interface EnqueueBody {
  webhook_url: string;
  event_type: string;
  payload: Record<string, unknown>;
}

export interface RetryBody {
  id: string;
}
