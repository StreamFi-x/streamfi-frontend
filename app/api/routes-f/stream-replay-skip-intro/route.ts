/**
 * POST /api/routes-f/stream-replay-skip-intro
 * Body: { streamId, introEndSeconds }
 */
import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";

export async function POST(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (typeof body.streamId !== "string" || body.streamId.length === 0) {
    return NextResponse.json({ error: "streamId is required" }, { status: 400 });
  }
  if (typeof body.introEndSeconds !== "number" || body.introEndSeconds < 0) {
    return NextResponse.json({ error: "introEndSeconds must be a non-negative number" }, { status: 400 });
  }

  return NextResponse.json({
    streamId: body.streamId,
    skipToSeconds: body.introEndSeconds,
    viewerId: session.userId ?? "unknown",
  });
}
