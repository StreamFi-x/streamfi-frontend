/**
 * GET  /api/routes-f/referral-reward-claim?user_id=<uuid>
 *   → lists all reward claims for a user (authenticated, must be user_id)
 *
 * POST /api/routes-f/referral-reward-claim
 *   body: { user_id, referral_code }
 *   → claims a referral reward. Authenticated; user_id must match session.
 *     Idempotent: re-claiming the same code returns the existing claim.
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

export type ClaimStatus = "pending" | "paid" | "rejected";

export interface RewardClaim {
  claim_id: string;
  user_id: string;
  referral_code: string;
  reward_amount_usdc: number;
  status: ClaimStatus;
  claimed_at: string;
  paid_at: string | null;
}

// Exported for test resets
// key: `${user_id}::${referral_code}` for dedup
export const claims = new Map<string, RewardClaim>();
// Valid referral codes → reward amount in USDC
export const validCodes = new Map<string, number>([
  ["STREAM10", 10],
  ["STREAM25", 25],
  ["PARTNER50", 50],
]);

// ---------------------------------------------------------------------------
// Schemas
// ---------------------------------------------------------------------------

const getQuerySchema = z.object({
  user_id: z.string().uuid(),
});

const postSchema = z.object({
  user_id: z.string().uuid(),
  referral_code: z.string().min(1).max(50).toUpperCase(),
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function claimKey(userId: string, code: string): string {
  return `${userId}::${code}`;
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

export async function GET(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  const result = validateQuery(req, getQuerySchema);
  if (result instanceof NextResponse) return result;
  const { user_id } = result.data;

  if (user_id !== session.userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const userClaims = Array.from(claims.values()).filter(
    c => c.user_id === user_id
  );
  return NextResponse.json({ claims: userClaims });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  const bodyResult = await validateBody(req, postSchema);
  if (bodyResult instanceof NextResponse) return bodyResult;
  const { user_id, referral_code } = bodyResult.data;

  if (user_id !== session.userId) {
    return NextResponse.json(
      { error: "user_id must match the authenticated user" },
      { status: 403 }
    );
  }

  // Validate referral code
  const rewardAmount = validCodes.get(referral_code);
  if (rewardAmount === undefined) {
    return NextResponse.json(
      { error: "Invalid or expired referral code" },
      { status: 404 }
    );
  }

  // Idempotency: same user + same code → return existing claim
  const key = claimKey(user_id, referral_code);
  const existing = claims.get(key);
  if (existing) {
    return NextResponse.json(
      { claim: existing, already_claimed: true },
      { status: 200 }
    );
  }

  const claim: RewardClaim = {
    claim_id: crypto.randomUUID(),
    user_id,
    referral_code,
    reward_amount_usdc: rewardAmount,
    status: "pending",
    claimed_at: new Date().toISOString(),
    paid_at: null,
  };

  claims.set(key, claim);
  return NextResponse.json({ claim, already_claimed: false }, { status: 201 });
}
