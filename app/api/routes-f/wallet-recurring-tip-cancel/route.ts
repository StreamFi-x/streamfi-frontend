/**
 * POST /api/routes-f/wallet-recurring-tip-cancel
 * Body: { tipId }
 */
import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";

const cancelled = new Map<string, { tipId: string; status: string; userId: string }>();

export async function POST(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (typeof body.tipId !== "string" || body.tipId.length === 0) {
    return NextResponse.json({ error: "tipId is required" }, { status: 400 });
  }

  const record = {
    tipId: body.tipId,
    status: "cancelled",
    userId: session.userId ?? "unknown",
  };
  cancelled.set(body.tipId, record);
  return NextResponse.json(record);
}
