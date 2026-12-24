/**
 * POST /api/routes-f/clip-moderation-decision
 * Body: { clipId, decision: "approve" | "reject", reason? }
 */
import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";

const DECISIONS = new Set(["approve", "reject"]);

export async function POST(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (typeof body.clipId !== "string" || body.clipId.length === 0) {
    return NextResponse.json({ error: "clipId is required" }, { status: 400 });
  }
  if (typeof body.decision !== "string" || !DECISIONS.has(body.decision)) {
    return NextResponse.json({ error: "decision must be approve or reject" }, { status: 400 });
  }

  return NextResponse.json({
    clipId: body.clipId,
    decision: body.decision,
    reason: typeof body.reason === "string" ? body.reason : null,
    moderatorId: session.userId ?? "unknown",
  });
}
