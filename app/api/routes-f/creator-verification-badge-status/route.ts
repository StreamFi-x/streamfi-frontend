/**
 * GET  /api/routes-f/creator-verification-badge-status?creator_id=<uuid>
 *   → returns the current verification badge status for a creator (public)
 *
 * POST /api/routes-f/creator-verification-badge-status
 *   body: { creator_id, action: "submit" | "revoke", reason? }
 *   → submit a new verification request (authenticated, must be creator_id)
 *     or revoke an existing badge (admin only — enforced via role field)
 *
 * Authentication: GET is public. POST requires session.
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

export type BadgeStatus = "none" | "pending" | "verified" | "rejected" | "revoked";

export interface VerificationRecord {
  creator_id: string;
  status: BadgeStatus;
  submitted_at: string | null;
  reviewed_at: string | null;
  reviewer_id: string | null;
  reason: string | null;
  badge_granted_at: string | null;
}

// Exported for test resets
export const verificationRecords = new Map<string, VerificationRecord>();
// Simple role store: userId → "admin" | "user"
export const userRoles = new Map<string, "admin" | "user">();

// ---------------------------------------------------------------------------
// Schemas
// ---------------------------------------------------------------------------

const getQuerySchema = z.object({
  creator_id: z.string().uuid(),
});

const postSchema = z.object({
  creator_id: z.string().uuid(),
  action: z.enum(["submit", "revoke"]),
  reason: z.string().max(500).optional(),
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function defaultRecord(creatorId: string): VerificationRecord {
  return {
    creator_id: creatorId,
    status: "none",
    submitted_at: null,
    reviewed_at: null,
    reviewer_id: null,
    reason: null,
    badge_granted_at: null,
  };
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

export async function GET(req: NextRequest): Promise<NextResponse> {
  const result = validateQuery(req, getQuerySchema);
  if (result instanceof NextResponse) return result;
  const { creator_id } = result.data;

  const record = verificationRecords.get(creator_id) ?? defaultRecord(creator_id);
  return NextResponse.json({ verification: record });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  const bodyResult = await validateBody(req, postSchema);
  if (bodyResult instanceof NextResponse) return bodyResult;
  const { creator_id, action, reason } = bodyResult.data;

  const existing = verificationRecords.get(creator_id) ?? defaultRecord(creator_id);

  if (action === "submit") {
    // Only the creator themselves can submit
    if (creator_id !== session.userId) {
      return NextResponse.json(
        { error: "creator_id must match the authenticated user" },
        { status: 403 }
      );
    }
    // Cannot submit again while pending or already verified
    if (existing.status === "pending") {
      return NextResponse.json(
        { error: "A verification request is already pending" },
        { status: 409 }
      );
    }
    if (existing.status === "verified") {
      return NextResponse.json(
        { error: "Creator is already verified" },
        { status: 409 }
      );
    }

    const updated: VerificationRecord = {
      ...existing,
      status: "pending",
      submitted_at: new Date().toISOString(),
      reviewed_at: null,
      reviewer_id: null,
      reason: reason ?? null,
      badge_granted_at: null,
    };
    verificationRecords.set(creator_id, updated);
    return NextResponse.json({ verification: updated }, { status: 201 });
  }

  // action === "revoke"
  const role = userRoles.get(session.userId) ?? "user";
  if (role !== "admin") {
    return NextResponse.json(
      { error: "Only admins can revoke verification badges" },
      { status: 403 }
    );
  }
  if (existing.status !== "verified") {
    return NextResponse.json(
      { error: "Creator does not have an active verification badge" },
      { status: 409 }
    );
  }

  const revoked: VerificationRecord = {
    ...existing,
    status: "revoked",
    reviewed_at: new Date().toISOString(),
    reviewer_id: session.userId,
    reason: reason ?? null,
    badge_granted_at: null,
  };
  verificationRecords.set(creator_id, revoked);
  return NextResponse.json({ verification: revoked });
}
