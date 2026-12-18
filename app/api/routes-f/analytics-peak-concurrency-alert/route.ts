/**
 * GET  /api/routes-f/analytics-peak-concurrency-alert
 *   Lists the signed-in creator's peak concurrency alerts, oldest first.
 * POST /api/routes-f/analytics-peak-concurrency-alert
 *   Body: { stream_id: uuid, threshold: integer 1..1000000 }
 *   201 with the alert. Alerts fire when concurrent viewers reach the threshold.
 *   400 invalid body, 401 without a session, 409 when the creator already has 20 alerts.
 */
import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifySession } from "@/lib/auth/verify-session";
import { validateBody } from "@/app/api/routes-f/_lib/validate";
import { MAX_ALERTS_PER_USER, addAlert, listAlerts } from "./store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  stream_id: z.string().uuid("stream_id must be a valid UUID"),
  threshold: z
    .number()
    .int("threshold must be an integer")
    .min(1, "threshold must be at least 1")
    .max(1_000_000, "threshold must be at most 1000000"),
});

function present(a: ReturnType<typeof listAlerts>[number]) {
  return {
    alert_id: a.alertId,
    stream_id: a.streamId,
    threshold: a.threshold,
    created_at: new Date(a.createdAt).toISOString(),
  };
}

export async function GET(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) return session.response;
  return NextResponse.json({ alerts: listAlerts(session.userId).map(present) });
}

export async function POST(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  const parsed = await validateBody(req, bodySchema);
  if (parsed instanceof NextResponse) return parsed;

  if (listAlerts(session.userId).length >= MAX_ALERTS_PER_USER) {
    return NextResponse.json(
      { error: `You can have at most ${MAX_ALERTS_PER_USER} peak alerts` },
      { status: 409 },
    );
  }

  const alert = {
    alertId: randomUUID(),
    userId: session.userId,
    streamId: parsed.data.stream_id,
    threshold: parsed.data.threshold,
    createdAt: Date.now(),
  };
  addAlert(alert);
  return NextResponse.json(present(alert), { status: 201 });
}
