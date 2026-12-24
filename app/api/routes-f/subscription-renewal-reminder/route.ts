/**
 * POST /api/routes-f/subscription-renewal-reminder
 * Body: { subscription_id: uuid, days_before?: integer 1..30 (default 3) }
 *
 * Schedules a renewal reminder that is sent `days_before` days before the subscription expires.
 * 202 with the reminder id and send time. 400 invalid body, 401 no session, 403 not the
 * subscriber, 404 unknown subscription, 409 when the send time has already passed.
 */
import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifySession } from "@/lib/auth/verify-session";
import { validateBody } from "@/app/api/routes-f/_lib/validate";
import { getSubscription, recordReminder } from "./store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DAY_MS = 24 * 60 * 60 * 1000;

const bodySchema = z.object({
  subscription_id: z.string().uuid("subscription_id must be a valid UUID"),
  days_before: z
    .number()
    .int("days_before must be an integer")
    .min(1, "days_before must be at least 1")
    .max(30, "days_before must be at most 30")
    .optional(),
});

export async function POST(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  const parsed = await validateBody(req, bodySchema);
  if (parsed instanceof NextResponse) return parsed;
  const { subscription_id: subscriptionId, days_before: daysBefore = 3 } = parsed.data;

  const subscription = getSubscription(subscriptionId);
  if (!subscription) {
    return NextResponse.json({ error: "Subscription not found" }, { status: 404 });
  }
  if (subscription.subscriberId !== session.userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const sendAt = new Date(subscription.expiresAt.getTime() - daysBefore * DAY_MS);
  if (sendAt.getTime() <= Date.now()) {
    return NextResponse.json(
      { error: "Reminder time has already passed for this subscription" },
      { status: 409 }
    );
  }

  const reminderId = randomUUID();
  recordReminder({
    reminderId,
    subscriptionId,
    subscriberId: session.userId,
    sendAt,
  });

  return NextResponse.json(
    { reminder_id: reminderId, send_at: sendAt.toISOString() },
    { status: 202 }
  );
}
