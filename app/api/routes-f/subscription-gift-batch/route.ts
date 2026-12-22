/**
 * POST /api/routes-f/subscription-gift-batch
 * Body: { tierId, recipientUserIds: string[], gifterWallet }
 */
import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";

function isWallet(value: string): boolean {
  return /^G[A-Z2-7]{55}$/.test(value);
}

export async function POST(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (typeof body.tierId !== "string" || body.tierId.length === 0) {
    return NextResponse.json({ error: "tierId is required" }, { status: 400 });
  }
  if (!Array.isArray(body.recipientUserIds) || body.recipientUserIds.length === 0) {
    return NextResponse.json({ error: "recipientUserIds must be a non-empty array" }, { status: 400 });
  }
  if (body.recipientUserIds.some((id) => typeof id !== "string" || id.length === 0)) {
    return NextResponse.json({ error: "each recipientUserId must be a string" }, { status: 400 });
  }
  if (typeof body.gifterWallet !== "string" || !isWallet(body.gifterWallet)) {
    return NextResponse.json({ error: "gifterWallet must be a valid Stellar public key" }, { status: 400 });
  }

  return NextResponse.json(
    {
      tierId: body.tierId,
      gifterWallet: body.gifterWallet,
      gifts: body.recipientUserIds.map((recipientUserId, index) => ({
        id: `gift_${index + 1}`,
        recipientUserId,
        status: "pending_signature",
      })),
    },
    { status: 201 },
  );
}
