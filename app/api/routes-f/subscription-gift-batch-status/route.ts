/**
 * GET /api/routes-f/subscription-gift-batch-status?batch_id=<uuid>
 *
 * Returns the progress of a gift batch the caller sent. Requires a session.
 * 400 invalid or missing batch_id, 401 no session, 403 caller is not the sender, 404 unknown batch.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifySession } from "@/lib/auth/verify-session";
import { validateQuery } from "@/app/api/routes-f/_lib/validate";
import { getGiftBatch } from "./store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({
  batch_id: z.string().uuid("batch_id must be a valid UUID"),
});

export async function GET(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  const parsed = validateQuery(req, querySchema);
  if (parsed instanceof NextResponse) return parsed;

  const batch = getGiftBatch(parsed.data.batch_id);
  if (!batch) {
    return NextResponse.json({ error: "Gift batch not found" }, { status: 404 });
  }
  if (batch.senderId !== session.userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({
    batch_id: batch.batchId,
    status: batch.status,
    total: batch.total,
    sent: batch.sent,
    failed: batch.failed,
    remaining: Math.max(0, batch.total - batch.sent - batch.failed),
  });
}
