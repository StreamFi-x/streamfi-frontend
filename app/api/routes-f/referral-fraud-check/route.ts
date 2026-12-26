/**
 * POST /api/routes-f/referral-fraud-check
 *   body: { referrer_id, referee_id, referral_code, ip_address? }
 *   → runs fraud detection heuristics and returns a risk verdict.
 *     Authenticated; admin or internal service only.
 *
 * GET  /api/routes-f/referral-fraud-check?referrer_id=<uuid>
 *   → returns all fraud-check records for a referrer (admin only)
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

export type RiskLevel = "low" | "medium" | "high";
export type FraudVerdict = "allow" | "review" | "block";

export interface FraudCheckRecord {
  check_id: string;
  referrer_id: string;
  referee_id: string;
  referral_code: string;
  ip_address: string | null;
  risk_level: RiskLevel;
  verdict: FraudVerdict;
  flags: string[];
  checked_at: string;
}

// Exported for test resets
export const fraudChecks = new Map<string, FraudCheckRecord>();
// Admin role store: userId → true means admin
export const adminUsers = new Set<string>();

// ---------------------------------------------------------------------------
// Schemas
// ---------------------------------------------------------------------------

const postSchema = z.object({
  referrer_id: z.string().uuid(),
  referee_id: z.string().uuid(),
  referral_code: z.string().min(1).max(50),
  ip_address: z.string().optional(),
});

const getQuerySchema = z.object({
  referrer_id: z.string().uuid(),
});

// ---------------------------------------------------------------------------
// Fraud heuristics
// ---------------------------------------------------------------------------

function runFraudHeuristics(
  referrerId: string,
  refereeId: string,
  ipAddress: string | null
): { riskLevel: RiskLevel; verdict: FraudVerdict; flags: string[] } {
  const flags: string[] = [];

  // Self-referral
  if (referrerId === refereeId) {
    flags.push("self_referral");
  }

  // Multiple claims from same IP
  const sameIpCount = ipAddress
    ? Array.from(fraudChecks.values()).filter(
        c => c.ip_address === ipAddress && c.referrer_id === referrerId
      ).length
    : 0;
  if (sameIpCount >= 3) {
    flags.push("ip_reuse");
  }

  // Referrer already has many referrals in a short window (last 10 min)
  const recentCount = Array.from(fraudChecks.values()).filter(c => {
    return (
      c.referrer_id === referrerId &&
      Date.now() - new Date(c.checked_at).getTime() < 10 * 60 * 1000
    );
  }).length;
  if (recentCount >= 5) {
    flags.push("velocity_breach");
  }

  const riskLevel: RiskLevel =
    flags.length === 0 ? "low" : flags.length === 1 ? "medium" : "high";

  const verdict: FraudVerdict =
    riskLevel === "low"
      ? "allow"
      : riskLevel === "medium"
      ? "review"
      : "block";

  return { riskLevel, verdict, flags };
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

export async function GET(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  if (!adminUsers.has(session.userId)) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const result = validateQuery(req, getQuerySchema);
  if (result instanceof NextResponse) return result;
  const { referrer_id } = result.data;

  const records = Array.from(fraudChecks.values()).filter(
    c => c.referrer_id === referrer_id
  );
  return NextResponse.json({ referrer_id, checks: records });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  if (!adminUsers.has(session.userId)) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const bodyResult = await validateBody(req, postSchema);
  if (bodyResult instanceof NextResponse) return bodyResult;
  const { referrer_id, referee_id, referral_code, ip_address } = bodyResult.data;

  if (referrer_id === referee_id) {
    // Run heuristics even for self-referral so it gets recorded
  }

  const { riskLevel, verdict, flags } = runFraudHeuristics(
    referrer_id,
    referee_id,
    ip_address ?? null
  );

  const record: FraudCheckRecord = {
    check_id: crypto.randomUUID(),
    referrer_id,
    referee_id,
    referral_code,
    ip_address: ip_address ?? null,
    risk_level: riskLevel,
    verdict,
    flags,
    checked_at: new Date().toISOString(),
  };

  fraudChecks.set(record.check_id, record);

  return NextResponse.json({ check: record }, { status: 201 });
}
