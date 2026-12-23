/**
 * POST /api/routes-f/wallet-exchange-rate-lock
 *   Locks an exchange rate for a wallet.
 *
 * GET /api/routes-f/wallet-exchange-rate-lock
 *   Retrieves a previously locked exchange rate by id/token/wallet.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { validateQuery } from "@/app/api/routes-f/_lib/validate";
import {
  createLock,
  getLock,
  getLocksByWallet,
  listLocks,
  deleteLock,
  consumeLock,
  expireLock,
  resetStore,
} from "./store";
import type { WalletExchangeRateLockRequest } from "./types";
import { isSupportedCurrency } from "./rates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({
  id: z.string().optional(),
  lock_id: z.string().optional(),
  lockId: z.string().optional(),
  token: z.string().optional(),
  lock_token: z.string().optional(),
  lockToken: z.string().optional(),
  wallet: z.string().optional(),
  address: z.string().optional(),
  public_key: z.string().optional(),
  publicKey: z.string().optional(),
  account: z.string().optional(),
});

const bodySchema = z
  .object({
    wallet: z.string().optional(),
    address: z.string().optional(),
    public_key: z.string().optional(),
    publicKey: z.string().optional(),
    account: z.string().optional(),
    id: z.string().optional(),
    wallet_id: z.string().optional(),
    walletId: z.string().optional(),
    user_id: z.string().optional(),
    userId: z.string().optional(),

    from: z.string().optional(),
    to: z.string().optional(),
    fromCurrency: z.string().optional(),
    toCurrency: z.string().optional(),
    from_currency: z.string().optional(),
    to_currency: z.string().optional(),
    source: z.string().optional(),
    target: z.string().optional(),
    asset: z.string().optional(),
    base: z.string().optional(),
    quote: z.string().optional(),

    amount: z.union([z.number(), z.string()]).optional(),
    value: z.union([z.number(), z.string()]).optional(),
    quantity: z.union([z.number(), z.string()]).optional(),

    fiat_amount_cents: z.union([z.number(), z.string()]).optional(),
    fiatAmountCents: z.union([z.number(), z.string()]).optional(),

    creator_id: z.string().optional(),
    creatorId: z.string().optional(),

    ttl: z.union([z.number(), z.string()]).optional(),
    ttlSeconds: z.union([z.number(), z.string()]).optional(),
    ttl_seconds: z.union([z.number(), z.string()]).optional(),
    duration: z.union([z.number(), z.string()]).optional(),
    lockDuration: z.union([z.number(), z.string()]).optional(),
    lock_duration: z.union([z.number(), z.string()]).optional(),
    expires_in: z.union([z.number(), z.string()]).optional(),
    expiresIn: z.union([z.number(), z.string()]).optional(),
  })
  .passthrough();

function resolveId(params: Record<string, unknown>): string | null {
  const candidates = [
    params.id,
    params.lock_id,
    params.lockId,
    params.token,
    params.lock_token,
    params.lockToken,
  ];
  for (const c of candidates) {
    if (typeof c === "string" && c.trim().length > 0) return c.trim();
  }
  return null;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const validation = validateQuery(req, querySchema);
  if (validation instanceof NextResponse) return validation;

  const data = validation.data as Record<string, unknown>;

  const lockId = resolveId(data);
  if (lockId) {
    const lock = getLock(lockId);
    if (!lock) {
      return NextResponse.json({ error: "Lock not found" }, { status: 404 });
    }
    // expiry check
    if (new Date(lock.expires_at).getTime() < Date.now()) {
      expireLock(lock.id);
      return NextResponse.json({ error: "Lock expired" }, { status: 410 });
    }
    return NextResponse.json({ success: true, lock, ...lock });
  }

  const wallet = (data.wallet ||
    data.address ||
    data.public_key ||
    data.publicKey ||
    data.account) as string | undefined;
  if (wallet && typeof wallet === "string" && wallet.trim().length > 0) {
    const locksForWallet = getLocksByWallet(wallet.trim());
    return NextResponse.json({
      success: true,
      wallet: wallet.trim(),
      locks: locksForWallet,
      count: locksForWallet.length,
    });
  }

  const all = listLocks();
  return NextResponse.json({ success: true, locks: all, count: all.length });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const validation = bodySchema.safeParse(raw);
  if (!validation.success) {
    return NextResponse.json(
      { error: "Invalid request body", details: validation.error.flatten() },
      { status: 400 }
    );
  }

  const data = validation.data as WalletExchangeRateLockRequest & Record<string, unknown>;

  // wallet required
  const walletCandidates = [
    data.wallet,
    data.address,
    data.public_key,
    data.publicKey,
    data.account,
    data.id,
    data.wallet_id,
    data.walletId,
    data.user_id,
    data.userId,
  ];
  const wallet = walletCandidates.find(
    (c) => typeof c === "string" && (c as string).trim().length > 0
  ) as string | undefined;
  if (!wallet) {
    return NextResponse.json({ error: "wallet is required" }, { status: 400 });
  }

  // currency validation (if provided)
  const fromRaw =
    data.from ?? data.fromCurrency ?? data.from_currency ?? data.source ?? data.base ?? data.base_currency ?? data.baseCurrency ?? data.asset;
  const toRaw =
    data.to ?? data.toCurrency ?? data.to_currency ?? data.target ?? data.quote ?? data.quote_currency ?? data.quoteCurrency;

  if (fromRaw !== undefined && !isSupportedCurrency(fromRaw)) {
    return NextResponse.json({ error: "Invalid from currency" }, { status: 400 });
  }
  if (toRaw !== undefined && !isSupportedCurrency(toRaw)) {
    return NextResponse.json({ error: "Invalid to currency" }, { status: 400 });
  }

  try {
    const lock = createLock({ ...(data as any), wallet: wallet.trim() });
    return NextResponse.json(
      {
        success: true,
        lock,
        lock_id: lock.lock_id,
        lock_token: lock.lock_token,
        id: lock.id,
        token: lock.lock_token,
        rate: lock.rate,
        locked_rate: lock.locked_rate,
        expires_at: lock.expires_at,
        ttl_seconds: lock.ttl_seconds,
        ...lock,
      },
      { status: 200 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create lock";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PUT(req: NextRequest): Promise<NextResponse> {
  return POST(req);
}

export async function PATCH(req: NextRequest): Promise<NextResponse> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const data = (raw || {}) as Record<string, unknown>;
  const id = resolveId(data);
  if (!id) {
    return NextResponse.json({ error: "lock id is required" }, { status: 400 });
  }
  const lock = getLock(id);
  if (!lock) {
    return NextResponse.json({ error: "Lock not found" }, { status: 404 });
  }
  // allow consuming
  if (data.consume === true || data.status === "consumed") {
    const consumed = consumeLock(id);
    return NextResponse.json({ success: true, lock: consumed, ... (consumed || {}) });
  }
  if (data.expire === true || data.status === "expired") {
    const expired = expireLock(id);
    return NextResponse.json({ success: true, lock: expired, ...(expired || {}) });
  }
  return NextResponse.json({ success: true, lock, ...lock });
}

export async function DELETE(req: NextRequest): Promise<NextResponse> {
  let raw: unknown = {};
  try {
    raw = await req.json();
  } catch {
    // allow query
  }
  const url = new URL(req.url);
  const params = Object.fromEntries(url.searchParams);
  const data = { ...params, ...(raw && typeof raw === "object" ? raw : {}) } as Record<string, unknown>;
  const id = resolveId(data);
  if (!id) {
    return NextResponse.json({ error: "lock id is required" }, { status: 400 });
  }
  const ok = deleteLock(id);
  if (!ok) {
    return NextResponse.json({ error: "Lock not found" }, { status: 404 });
  }
  return NextResponse.json({ success: true, deleted: true });
}

// keep resetStore accessible via re-export for tests
export { resetStore };
