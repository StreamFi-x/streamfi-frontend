/**
 * GET  /api/routes-f/chat-subscriber-only-schedule?creator_id=<uuid>
 *   → returns the active schedule (or null if none)
 *
 * POST /api/routes-f/chat-subscriber-only-schedule
 *   body: { creator_id, windows: [{ day, start_time, end_time }] }
 *   → creates or replaces the schedule
 *
 * DELETE /api/routes-f/chat-subscriber-only-schedule?creator_id=<uuid>
 *   → removes the schedule (chat reverts to unrestricted)
 *
 * Authentication: POST and DELETE require the caller to be the creator
 * identified by creator_id. GET is public so the stream player can apply
 * the restriction without exposing session details.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifySession } from "@/lib/auth/verify-session";
import { validateBody, validateQuery } from "@/app/api/routes-f/_lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface TimeWindow {
  /** 0 = Sunday … 6 = Saturday */
  day: number;
  /** "HH:MM" 24-hour, e.g. "18:00" */
  start_time: string;
  /** "HH:MM" 24-hour, e.g. "22:00" */
  end_time: string;
}

export interface SubscriberOnlySchedule {
  schedule_id: string;
  creator_id: string;
  windows: TimeWindow[];
  created_at: string;
  updated_at: string;
}

// Exported so tests can reset between runs.
export const schedules = new Map<string, SubscriberOnlySchedule>();

// ---------------------------------------------------------------------------
// Validation schemas
// ---------------------------------------------------------------------------

const timeWindowSchema = z.object({
  day: z.number().int().min(0).max(6, { message: "day must be 0 (Sun) – 6 (Sat)" }),
  start_time: z
    .string()
    .regex(/^\d{2}:\d{2}$/, { message: "start_time must be HH:MM" }),
  end_time: z
    .string()
    .regex(/^\d{2}:\d{2}$/, { message: "end_time must be HH:MM" }),
}).refine(
  w => w.start_time < w.end_time,
  { message: "start_time must be before end_time" }
);

const postSchema = z.object({
  creator_id: z.string().uuid(),
  windows: z
    .array(timeWindowSchema)
    .min(1, { message: "At least one time window is required" })
    .max(14, { message: "Cannot exceed 14 windows per schedule" }),
});

const getQuerySchema = z.object({
  creator_id: z.string().uuid(),
});

const deleteQuerySchema = z.object({
  creator_id: z.string().uuid(),
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function generateId(): string {
  return crypto.randomUUID();
}

function now(): string {
  return new Date().toISOString();
}

// ---------------------------------------------------------------------------
// Route handlers
// ---------------------------------------------------------------------------

export async function GET(req: NextRequest): Promise<NextResponse> {
  const result = validateQuery(req, getQuerySchema);
  if (result instanceof NextResponse) return result;
  const { creator_id } = result.data;

  const schedule = schedules.get(creator_id) ?? null;
  return NextResponse.json({ schedule });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  const bodyResult = await validateBody(req, postSchema);
  if (bodyResult instanceof NextResponse) return bodyResult;
  const { creator_id, windows } = bodyResult.data;

  if (creator_id !== session.userId) {
    return NextResponse.json(
      { error: "creator_id must match the authenticated user" },
      { status: 403 }
    );
  }

  const existing = schedules.get(creator_id);
  const ts = now();

  const schedule: SubscriberOnlySchedule = {
    schedule_id: existing?.schedule_id ?? generateId(),
    creator_id,
    windows,
    created_at: existing?.created_at ?? ts,
    updated_at: ts,
  };

  schedules.set(creator_id, schedule);

  return NextResponse.json({ schedule }, { status: existing ? 200 : 201 });
}

export async function DELETE(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  const result = validateQuery(req, deleteQuerySchema);
  if (result instanceof NextResponse) return result;
  const { creator_id } = result.data;

  if (creator_id !== session.userId) {
    return NextResponse.json(
      { error: "creator_id must match the authenticated user" },
      { status: 403 }
    );
  }

  const existed = schedules.has(creator_id);
  schedules.delete(creator_id);

  if (!existed) {
    return NextResponse.json(
      { error: "No schedule found for this creator" },
      { status: 404 }
    );
  }

  return NextResponse.json({ success: true });
}
