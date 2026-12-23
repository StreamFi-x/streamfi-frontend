export interface SendTestWebhookBody {
  webhook_url: string;
  event_type?: string;
}

export interface SendTestWebhookResult {
  delivered: boolean;
  status_code: number | null;
  error: string | null;
}
