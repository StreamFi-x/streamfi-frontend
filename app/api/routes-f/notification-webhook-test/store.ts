import type { SendTestWebhookResult } from "./types";

export class InvalidWebhookUrlError extends Error {}

const PRIVATE_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^0\.0\.0\.0$/,
  /^::1$/,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
];

/** Rejects anything that isn't an https:// URL pointing at an obviously-public host. */
export function assertSafeWebhookUrl(rawUrl: string): URL {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new InvalidWebhookUrlError(`'${rawUrl}' is not a valid URL`);
  }

  if (url.protocol !== "https:") {
    throw new InvalidWebhookUrlError("webhook_url must use https://");
  }

  if (PRIVATE_HOST_PATTERNS.some(pattern => pattern.test(url.hostname))) {
    throw new InvalidWebhookUrlError(
      `webhook_url host '${url.hostname}' is not allowed`
    );
  }

  return url;
}

export type Deliver = (
  url: string,
  init: { method: string; headers: Record<string, string>; body: string }
) => Promise<{ status: number }>;

const defaultDeliver: Deliver = async (url, init) => {
  const res = await fetch(url, init);
  return { status: res.status };
};

export async function sendTestWebhook(
  webhookUrl: string,
  eventType: string,
  deliver: Deliver = defaultDeliver
): Promise<SendTestWebhookResult> {
  const url = assertSafeWebhookUrl(webhookUrl);

  const payload = JSON.stringify({
    event: eventType,
    test: true,
    sent_at: new Date().toISOString(),
  });

  try {
    const { status } = await deliver(url.toString(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
    });
    return { delivered: status >= 200 && status < 300, status_code: status, error: null };
  } catch (err) {
    return {
      delivered: false,
      status_code: null,
      error: err instanceof Error ? err.message : "delivery failed",
    };
  }
}
