/**
 * GET    /api/routes-f/chat-slow-mode-schedule?creator_id=<uuid>
 *   → returns the slow-mode schedule for a creator (public)
 *
 * POST   /api/routes-f/chat-slow-mode-schedule
 *   body: { creator_id, windows: [{ day, start_time, end_time, delay_seconds }] }
 *   → creates or replaces the schedule. Authenticated; creator_id must match session.
 *
 * DELETE /api/routes-f/chat-slow-mode-schedule?creator_id=<uuid>
 *   → removes the schedule (chat reverts to unrestricted). Auth required.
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

export interface SlowModeWindow {
  day: number;           // 0 (Sun) – 6 (Sat)
  start_time: string;    // "HH:MM"
  end_time: string;      // "HH:MM"
  delay_seconds: number; // 1 – 1800 (30 min max)
}

export interface SlowModeSchedule {
  schedule_id: string;
  creator_id: string;
  windows: SlowModeWindow[];
  created_at: string;
  updated_at: string;
}

export const schedules = new Map<string, SlowModeSchedule>();

// ---------------------------------------------------------------------------
// Schemas
// ---------------------------------------------------------------------------

const windowSchema = z.object({
  day: z.number().int().min(0).max(6),
  start_time: z.string().regex(/^\d{2}:\d{2}$/, "Must be HH:MM"),
  end_time: z.string().regex(/^\d{2}:\d{2}$/, "Must be HH:MM"),
  delay_seconds: z.number().int().min(1).max(1800),
}).refine(w => w.start_time < w.end_time, { message: "start_time must be before end_time" });

const postSchema = z.object({
  creator_id: z.string().uuid(),
  windows: z.array(windowSchema).min(1).max(14),
});

const querySchema = z.object({ creator_id: z.string().uuid() });

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

export async function GET(req: NextRequest): Promise<NextResponse> {
  const result = validateQuery(req, querySchema);
  if (result instanceof NextResponse) return result;
  const schedule = schedules.get(result.data.creator_id) ?? null;
  return NextResponse.json({ schedule });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  const bodyResult = await validateBody(req, postSchema);
  if (bodyResult instanceof NextResponse) return bodyResult;
  const { creator_id, windows } = bodyResult.data;

  if (creator_id !== session.userId) {
    return NextResponse.json({ error: "creator_id must match the authenticated user" }, { status: 403 });
  }

  const existing = schedules.get(creator_id);
  const ts = new Date().toISOString();

  const schedule: SlowModeSchedule = {
    schedule_id: existing?.schedule_id ?? crypto.randomUUID(),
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

  const result = validateQuery(req, querySchema);
  if (result instanceof NextResponse) return result;
  const { creator_id } = result.data;

  if (creator_id !== session.userId) {
    return NextResponse.json({ error: "creator_id must match the authenticated user" }, { status: 403 });
  }

  if (!schedules.has(creator_id)) {
    return NextResponse.json({ error: "No schedule found for this creator" }, { status: 404 });
  }

  schedules.delete(creator_id);
  return NextResponse.json({ success: true });
}
