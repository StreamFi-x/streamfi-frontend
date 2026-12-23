export interface PaymentRetryState {
  subscription_id: string;
  attempts: number;
  last_attempted_at: string;
  next_retry_at: string | null;
  exhausted: boolean;
}

export interface RetryPaymentBody {
  subscription_id: string;
}
