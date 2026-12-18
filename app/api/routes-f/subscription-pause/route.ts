/**
 * POST /api/routes-f/subscription-pause
 *   body: { subscription_id, pause_until? }
 *   → Pauses a subscription. Access remains active through expires_at but
 *     auto-renewal is deferred until the pause window elapses or the
 *     subscriber resumes manually. Idempotent: pausing an already-paused
 *     subscription refreshes the pause_until value.
 *
 * DELETE /api/routes-f/subscription-pause?subscription_id=<uuid>
 *   → Resumes a paused subscription (clears the pause).
 *
 * GET /api/routes-f/subscription-pause?subscription_id=<uuid>
 *   → Returns the current pause state.
 *
 * Authentication: all verbs require the caller to be the subscriber.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifySession } from "@/lib/auth/verify-session";
import { validateBody, validateQuery } from "@/app/api/routes-f/_lib/validate";
import { subscriptions } from "@/app/api/routes-f/subscriptions/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ---------------------------------------------------------------------------
// In-memory pause store
// ---------------------------------------------------------------------------

export interface PauseRecord {
  subscription_id: string;
  paused_at: string;
  pause_until: string | null;
}

// Exported so tests can reset between runs.
export const pauseRecords = new Map<string, PauseRecord>();

// Max pause duration: 90 days
const MAX_PAUSE_DAYS = 90;

// ---------------------------------------------------------------------------
// Validation schemas
// ---------------------------------------------------------------------------

const postSchema = z.object({
  subscription_id: z.string().uuid(),
  /** ISO-8601 datetime. Defaults to 30 days from now if omitted. */
  pause_until: z.string().datetime().optional(),
});

const querySchema = z.object({
  subscription_id: z.string().uuid(),
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function defaultPauseUntil(): string {
  return new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
}

// ---------------------------------------------------------------------------
// Route handlers
// ---------------------------------------------------------------------------

export async function GET(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  const result = validateQuery(req, querySchema);
  if (result instanceof NextResponse) return result;
  const { subscription_id } = result.data;

  const sub = subscriptions.get(subscription_id);
  if (!sub) {
    return NextResponse.json({ error: "Subscription not found" }, { status: 404 });
  }
  if (sub.subscriber_id !== session.userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const pause = pauseRecords.get(subscription_id) ?? null;
  return NextResponse.json({ subscription_id, pause });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  const bodyResult = await validateBody(req, postSchema);
  if (bodyResult instanceof NextResponse) return bodyResult;
  const { subscription_id, pause_until } = bodyResult.data;

  const sub = subscriptions.get(subscription_id);
  if (!sub) {
    return NextResponse.json({ error: "Subscription not found" }, { status: 404 });
  }
  if (sub.subscriber_id !== session.userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (sub.status === "cancelled") {
    return NextResponse.json(
      { error: "Cannot pause a cancelled subscription" },
      { status: 409 }
    );
  }

  const resolvedUntil = pause_until ?? defaultPauseUntil();

  // Enforce max pause duration
  const pauseMs = new Date(resolvedUntil).getTime() - Date.now();
  if (pauseMs > MAX_PAUSE_DAYS * 24 * 60 * 60 * 1000) {
    return NextResponse.json(
      { error: `pause_until cannot exceed ${MAX_PAUSE_DAYS} days from now` },
      { status: 400 }
    );
  }

  const record: PauseRecord = {
    subscription_id,
    paused_at: new Date().toISOString(),
    pause_until: resolvedUntil,
  };
  pauseRecords.set(subscription_id, record);

  return NextResponse.json({
    success: true,
    subscription_id,
    paused_at: record.paused_at,
    pause_until: record.pause_until,
  });
}

export async function DELETE(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  const result = validateQuery(req, querySchema);
  if (result instanceof NextResponse) return result;
  const { subscription_id } = result.data;

  const sub = subscriptions.get(subscription_id);
  if (!sub) {
    return NextResponse.json({ error: "Subscription not found" }, { status: 404 });
  }
  if (sub.subscriber_id !== session.userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const wasPaused = pauseRecords.has(subscription_id);
  pauseRecords.delete(subscription_id);

  if (!wasPaused) {
    return NextResponse.json(
      { error: "Subscription is not currently paused" },
      { status: 409 }
    );
  }

  return NextResponse.json({ success: true, subscription_id, status: "resumed" });
}
