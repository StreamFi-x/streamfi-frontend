/**
 * GET  /api/routes-f/creator-partner-program-status?creator_id=<uuid>
 *   → returns current partner program status for a creator (public)
 *
 * POST /api/routes-f/creator-partner-program-status
 *   body: { creator_id, action: "apply" | "withdraw" | "approve" | "reject", reason? }
 *   → apply/withdraw: creator only. approve/reject: admin only.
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

export type PartnerStatus = "none" | "pending" | "active" | "rejected" | "withdrawn";

export interface PartnerRecord {
  creator_id: string;
  status: PartnerStatus;
  applied_at: string | null;
  reviewed_at: string | null;
  reviewer_id: string | null;
  reason: string | null;
  activated_at: string | null;
}

export const partnerRecords = new Map<string, PartnerRecord>();
export const adminUsers = new Set<string>();

// ---------------------------------------------------------------------------
// Schemas
// ---------------------------------------------------------------------------

const getSchema = z.object({ creator_id: z.string().uuid() });

const postSchema = z.object({
  creator_id: z.string().uuid(),
  action: z.enum(["apply", "withdraw", "approve", "reject"]),
  reason: z.string().max(500).optional(),
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function defaultRecord(creatorId: string): PartnerRecord {
  return {
    creator_id: creatorId, status: "none",
    applied_at: null, reviewed_at: null,
    reviewer_id: null, reason: null, activated_at: null,
  };
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

export async function GET(req: NextRequest): Promise<NextResponse> {
  const result = validateQuery(req, getSchema);
  if (result instanceof NextResponse) return result;
  const record = partnerRecords.get(result.data.creator_id) ?? defaultRecord(result.data.creator_id);
  return NextResponse.json({ partner: record });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  const bodyResult = await validateBody(req, postSchema);
  if (bodyResult instanceof NextResponse) return bodyResult;
  const { creator_id, action, reason } = bodyResult.data;

  const existing = partnerRecords.get(creator_id) ?? defaultRecord(creator_id);
  const ts = new Date().toISOString();

  if (action === "apply") {
    if (creator_id !== session.userId) {
      return NextResponse.json({ error: "creator_id must match the authenticated user" }, { status: 403 });
    }
    if (existing.status === "pending") {
      return NextResponse.json({ error: "Application already pending" }, { status: 409 });
    }
    if (existing.status === "active") {
      return NextResponse.json({ error: "Creator is already a partner" }, { status: 409 });
    }
    const updated: PartnerRecord = { ...existing, status: "pending", applied_at: ts, reviewed_at: null, reviewer_id: null, reason: reason ?? null };
    partnerRecords.set(creator_id, updated);
    return NextResponse.json({ partner: updated }, { status: 201 });
  }

  if (action === "withdraw") {
    if (creator_id !== session.userId) {
      return NextResponse.json({ error: "creator_id must match the authenticated user" }, { status: 403 });
    }
    if (existing.status !== "pending") {
      return NextResponse.json({ error: "No pending application to withdraw" }, { status: 409 });
    }
    const updated: PartnerRecord = { ...existing, status: "withdrawn", reviewed_at: ts };
    partnerRecords.set(creator_id, updated);
    return NextResponse.json({ partner: updated });
  }

  // approve / reject — admin only
  if (!adminUsers.has(session.userId)) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }
  if (existing.status !== "pending") {
    return NextResponse.json({ error: "No pending application to review" }, { status: 409 });
  }

  const updated: PartnerRecord = {
    ...existing,
    status: action === "approve" ? "active" : "rejected",
    reviewed_at: ts,
    reviewer_id: session.userId,
    reason: reason ?? null,
    activated_at: action === "approve" ? ts : null,
  };
  partnerRecords.set(creator_id, updated);
  return NextResponse.json({ partner: updated });
}
