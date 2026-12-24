/**
 * POST /api/routes-f/notification-webhook-test
 * Sends a one-off test payload to a creator-configured notification
 * webhook so they can confirm it's wired up correctly before relying on it.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { validateBody } from "@/app/api/routes-f/_lib/validate";
import { sendTestWebhook, InvalidWebhookUrlError } from "./store";

const bodySchema = z.object({
  webhook_url: z.string().min(1, "webhook_url is required"),
  event_type: z.string().min(1).optional().default("test.notification"),
});

export async function POST(req: NextRequest): Promise<NextResponse> {
  const bodyResult = await validateBody(req, bodySchema);
  if (bodyResult instanceof NextResponse) {
    return bodyResult;
  }
  const { webhook_url, event_type } = bodyResult.data;

  try {
    const result = await sendTestWebhook(webhook_url, event_type);
    return NextResponse.json(result, { status: result.delivered ? 200 : 502 });
  } catch (error) {
    if (error instanceof InvalidWebhookUrlError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }
}
