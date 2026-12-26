/**
 * GET  /api/routes-f/creator-content-calendar-reminder
 *   Lists the creator's content reminders, soonest publish time first.
 * POST /api/routes-f/creator-content-calendar-reminder
 *   Body: { title: string 1..120, publish_at: ISO 8601 date-time in the future,
 *           remind_minutes_before?: integer 5..1440 (default 60) }
 *   201 with the reminder. 400 for bad input, 401 without a session,
 *   409 when the creator already has 100 reminders.
 */
import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifySession } from "@/lib/auth/verify-session";
import { validateBody } from "@/app/api/routes-f/_lib/validate";
import {
  MAX_REMINDERS_PER_USER,
  addReminder,
  listReminders,
  type CalendarReminder,
} from "./store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "title is required")
    .max(120, "title must be at most 120 characters"),
  publish_at: z
    .string()
    .datetime({ message: "publish_at must be an ISO 8601 date-time" }),
  remind_minutes_before: z
    .number()
    .int("remind_minutes_before must be an integer")
    .min(5, "remind_minutes_before must be at least 5")
    .max(1440, "remind_minutes_before must be at most 1440")
    .optional(),
});

function present(r: CalendarReminder) {
  return {
    reminder_id: r.reminderId,
    title: r.title,
    publish_at: new Date(r.publishAt).toISOString(),
    remind_minutes_before: r.remindMinutesBefore,
    remind_at: new Date(
      r.publishAt - r.remindMinutesBefore * 60_000
    ).toISOString(),
  };
}

export async function GET(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) return session.response;
  return NextResponse.json({
    reminders: listReminders(session.userId).map(present),
  });
}

export async function POST(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  const parsed = await validateBody(req, bodySchema);
  if (parsed instanceof NextResponse) return parsed;

  const publishAt = Date.parse(parsed.data.publish_at);
  if (publishAt <= Date.now()) {
    return NextResponse.json(
      { error: "publish_at must be in the future" },
      { status: 400 }
    );
  }
  if (listReminders(session.userId).length >= MAX_REMINDERS_PER_USER) {
    return NextResponse.json(
      { error: `You can have at most ${MAX_REMINDERS_PER_USER} reminders` },
      { status: 409 }
    );
  }

  const reminder: CalendarReminder = {
    reminderId: randomUUID(),
    userId: session.userId,
    title: parsed.data.title,
    publishAt,
    remindMinutesBefore: parsed.data.remind_minutes_before ?? 60,
  };
  addReminder(reminder);
  return NextResponse.json(present(reminder), { status: 201 });
}
