/**
 * GET /api/routes-f/wallet-multi-currency-display
 *   Returns a wallet's balances across multiple currencies.
 *
 *   Query: wallet (or address/public_key/publicKey/account/id), currencies (comma-separated)
 *
 * POST /api/routes-f/wallet-multi-currency-display
 *   Body: { wallet | address | public_key | publicKey | account | id, currencies? }
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { validateQuery } from "@/app/api/routes-f/_lib/validate";
import {
  computeBalances,
  listCurrencies,
  SUPPORTED_CURRENCIES,
} from "./store";
import type { CurrencyCode, WalletMultiCurrencyDisplayRequest } from "./types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CURRENCY_VALUES = ["XLM", "USDC", "BTC", "ETH"] as const;

const querySchema = z.object({
  wallet: z.string().optional(),
  address: z.string().optional(),
  public_key: z.string().optional(),
  publicKey: z.string().optional(),
  account: z.string().optional(),
  id: z.string().optional(),
  currencies: z.string().optional(),
});

const bodySchema = z
  .object({
    wallet: z.string().optional(),
    address: z.string().optional(),
    public_key: z.string().optional(),
    publicKey: z.string().optional(),
    account: z.string().optional(),
    id: z.string().optional(),
    currencies: z.union([z.string(), z.array(z.string())]).optional(),
    amount: z.number().finite().optional(),
    from: z.enum(CURRENCY_VALUES).optional(),
  })
  .passthrough();

function resolveWallet(params: Record<string, unknown>): string | null {
  const candidates = [
    params.wallet,
    params.address,
    params.public_key,
    params.publicKey,
    params.account,
    params.id,
  ];
  for (const c of candidates) {
    if (typeof c === "string" && c.trim().length > 0) return c.trim();
  }
  return null;
}

function parseCurrencies(raw: unknown): CurrencyCode[] | undefined {
  if (raw === undefined || raw === null) return undefined;
  let list: string[] = [];
  if (Array.isArray(raw)) {
    list = raw.map((v) => String(v));
  } else if (typeof raw === "string") {
    list = raw.split(",").map((s) => s.trim()).filter(Boolean);
  }
  const filtered = list.filter((c) =>
    (SUPPORTED_CURRENCIES as string[]).includes(c.toUpperCase())
  ) as CurrencyCode[];
  return filtered.length > 0 ? filtered.map((c) => c.toUpperCase() as CurrencyCode) : undefined;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const validation = validateQuery(req, querySchema);
  if (validation instanceof NextResponse) return validation;

  const wallet = resolveWallet(validation.data as Record<string, unknown>);
  if (!wallet) {
    return NextResponse.json({ error: "wallet is required" }, { status: 400 });
  }

  const currencies = parseCurrencies(validation.data.currencies);
  const result = computeBalances(wallet, currencies);
  if (!result) {
    return NextResponse.json({ error: "Wallet not found" }, { status: 404 });
  }

  return NextResponse.json(result);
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

  const data = validation.data as WalletMultiCurrencyDisplayRequest & Record<string, unknown>;
  const wallet = resolveWallet(data);
  if (!wallet) {
    return NextResponse.json({ error: "wallet is required" }, { status: 400 });
  }

  const currencies = parseCurrencies(data.currencies);
  const result = computeBalances(wallet, currencies);
  if (!result) {
    return NextResponse.json({ error: "Wallet not found" }, { status: 404 });
  }

  return NextResponse.json(result);
}

export { listCurrencies };
