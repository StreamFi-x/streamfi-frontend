/**
 * POST /api/routes-f/wallet-recurring-tip-setup
 * Body: { recipientId, amount, intervalDays, wallet }
 */
import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";

const tips = new Map<string, { id: string; userId: string; recipientId: string; amount: number; intervalDays: number; wallet: string; status: string }>();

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

  const recipientId = body.recipientId;
  const amount = body.amount;
  const intervalDays = body.intervalDays;
  const wallet = body.wallet;

  if (typeof recipientId !== "string" || recipientId.length === 0) {
    return NextResponse.json({ error: "recipientId is required" }, { status: 400 });
  }
  if (typeof amount !== "number" || amount <= 0) {
    return NextResponse.json({ error: "amount must be a positive number" }, { status: 400 });
  }
  if (typeof intervalDays !== "number" || intervalDays < 1) {
    return NextResponse.json({ error: "intervalDays must be at least 1" }, { status: 400 });
  }
  if (typeof wallet !== "string" || !isWallet(wallet)) {
    return NextResponse.json({ error: "wallet must be a valid Stellar public key" }, { status: 400 });
  }

  const id = `tip_${tips.size + 1}`;
  const record = {
    id,
    userId: session.userId ?? "unknown",
    recipientId,
    amount,
    intervalDays,
    wallet,
    status: "active",
  };
  tips.set(id, record);
  return NextResponse.json(record, { status: 201 });
}
