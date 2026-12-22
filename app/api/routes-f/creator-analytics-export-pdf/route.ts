/**
 * POST /api/routes-f/creator-analytics-export-pdf
 * Body: { creatorId, rangeDays? }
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

  if (typeof body.creatorId !== "string" || body.creatorId.length === 0) {
    return NextResponse.json({ error: "creatorId is required" }, { status: 400 });
  }
  if (session.userId && session.userId !== body.creatorId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rangeDays = typeof body.rangeDays === "number" ? body.rangeDays : 30;
  if (rangeDays < 1 || rangeDays > 365) {
    return NextResponse.json({ error: "rangeDays must be between 1 and 365" }, { status: 400 });
  }

  return NextResponse.json({
    creatorId: body.creatorId,
    rangeDays,
    format: "pdf",
    downloadUrl: `/exports/${body.creatorId}-${rangeDays}.pdf`,
  });
}
