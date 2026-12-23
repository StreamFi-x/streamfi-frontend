import { randomBytes } from "crypto";
import type {
  CurrencyCode,
  ExchangeRateLock,
  LockStatus,
  WalletExchangeRateLockRequest,
} from "./types";
import { USD_RATES, normalizeCurrency, crossRate } from "./rates";

const DEFAULT_TTL_SECONDS = 300;

export type LockStore = Map<string, ExchangeRateLock>;

export const lockStore: LockStore = new Map();
export const locks: LockStore = lockStore;
export const rateLocks: LockStore = lockStore;
export const rate_locks: LockStore = lockStore;
export const walletExchangeRateLocks: LockStore = lockStore;
export const wallet_exchange_rate_locks: LockStore = lockStore;
export const exchangeRateLocks: LockStore = lockStore;
export const exchange_rate_locks: LockStore = lockStore;
export const store: LockStore = lockStore;

// Seed data (empty by default; re-seeded on reset)
export const SEED_LOCKS: Record<string, ExchangeRateLock> = {};
export const SEED_LOCKS_LIST: ExchangeRateLock[] = [];
export const seedLocks: ExchangeRateLock[] = SEED_LOCKS_LIST;
export const seedData: ExchangeRateLock[] = SEED_LOCKS_LIST;

let counter = 0;

function generateId(): string {
  return `lock_${++counter}`;
}

function generateToken(): string {
  return randomBytes(32).toString("hex");
}

function resolveWallet(params: Record<string, unknown>): string | null {
  const candidates = [
    params.wallet,
    params.address,
    params.public_key,
    params.publicKey,
    params.account,
    params.id,
    params.wallet_id,
    params.walletId,
    params.user_id,
    params.userId,
  ];
  for (const c of candidates) {
    if (typeof c === "string" && c.trim().length > 0) return c.trim();
  }
  return null;
}

function resolveFrom(params: Record<string, unknown>): CurrencyCode {
  return normalizeCurrency(
    params.from ??
      params.fromCurrency ??
      params.from_currency ??
      params.source ??
      params.base ??
      params.base_currency ??
      params.baseCurrency ??
      params.asset,
    "XLM"
  );
}

function resolveTo(params: Record<string, unknown>): CurrencyCode {
  return normalizeCurrency(
    params.to ??
      params.toCurrency ??
      params.to_currency ??
      params.target ??
      params.quote ??
      params.quote_currency ??
      params.quoteCurrency,
    "USDC"
  );
}

function resolveAmount(params: Record<string, unknown>): number | null {
  const candidates = [params.amount, params.value, params.quantity];
  for (const c of candidates) {
    if (typeof c === "number" && Number.isFinite(c)) return c;
    if (typeof c === "string" && c.trim() !== "" && !Number.isNaN(Number(c))) {
      return Number(c);
    }
  }
  return null;
}

function resolveTtl(params: Record<string, unknown>): number {
  const candidates = [
    params.ttl,
    params.ttlSeconds,
    params.ttl_seconds,
    params.duration,
    params.lockDuration,
    params.lock_duration,
    params.expires_in,
    params.expiresIn,
  ];
  for (const c of candidates) {
    if (typeof c === "number" && Number.isFinite(c) && c > 0) return Math.floor(c);
    if (typeof c === "string" && c.trim() !== "" && !Number.isNaN(Number(c))) {
      const n = Number(c);
      if (n > 0) return Math.floor(n);
    }
  }
  return DEFAULT_TTL_SECONDS;
}

function resolveFiatCents(params: Record<string, unknown>): number | null {
  const candidates = [params.fiat_amount_cents, params.fiatAmountCents];
  for (const c of candidates) {
    if (typeof c === "number" && Number.isFinite(c)) return Math.floor(c);
    if (typeof c === "string" && c.trim() !== "" && !Number.isNaN(Number(c))) {
      return Math.floor(Number(c));
    }
  }
  return null;
}

export interface CreateLockOptions {
  wallet: string;
  from?: CurrencyCode;
  to?: CurrencyCode;
  amount?: number | null;
  ttlSeconds?: number;
  fiatAmountCents?: number | null;
  now?: number;
}

export function createLock(
  input: WalletExchangeRateLockRequest | CreateLockOptions,
  now: number = Date.now()
): ExchangeRateLock {
  const params = (input || {}) as Record<string, unknown>;
  const opts = input as CreateLockOptions;

  const wallet =
    (typeof opts.wallet === "string" && opts.wallet.trim().length > 0
      ? opts.wallet.trim()
      : null) || resolveWallet(params);
  if (!wallet) throw new Error("wallet is required");

  const from = opts.from
    ? (opts.from as CurrencyCode)
    : resolveFrom(params);
  const to = opts.to ? (opts.to as CurrencyCode) : resolveTo(params);

  const ttlSeconds =
    typeof opts.ttlSeconds === "number" && opts.ttlSeconds > 0
      ? Math.floor(opts.ttlSeconds)
      : resolveTtl(params);

  const amount =
    typeof opts.amount === "number" ? opts.amount : resolveAmount(params);

  const fiatAmountCents =
    typeof opts.fiatAmountCents === "number"
      ? opts.fiatAmountCents
      : resolveFiatCents(params);

  const nowMs = typeof opts.now === "number" ? opts.now : now;

  const rate = crossRate(from, to);

  // If fiat amount provided, compute quoted xlm amount using XLM/USD rate
  let quotedXlmAmount: number | null = null;
  let computedFiatCents: number | null = fiatAmountCents;
  if (fiatAmountCents !== null) {
    const xlmRate = USD_RATES.XLM;
    const fiatDollars = fiatAmountCents / 100;
    quotedXlmAmount = parseFloat((fiatDollars / xlmRate).toFixed(7));
  } else if (amount !== null && from === "XLM" && to === "USDC") {
    computedFiatCents = Math.round(amount * USD_RATES.XLM * 100);
    quotedXlmAmount = amount;
  }

  const id = generateId();
  const token = generateToken();
  const createdAt = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + ttlSeconds * 1000).toISOString();

  const lock: ExchangeRateLock = {
    id,
    lock_id: id,
    lockId: id,
    lock_token: token,
    lockToken: token,
    token,
    quote_token: token,
    quoteToken: token,
    quote_id: id,
    quoteId: id,

    wallet,

    from,
    to,
    from_currency: from,
    to_currency: to,
    fromCurrency: from,
    toCurrency: to,
    source: from,
    target: to,
    base_currency: from,
    quote_currency: to,
    baseCurrency: from,
    quoteCurrency: to,

    amount,
    value: amount,
    quantity: amount,

    rate,
    locked_rate: rate,
    lockedRate: rate,
    quoted_rate: rate,
    quotedRate: rate,
    exchange_rate: rate,
    exchangeRate: rate,
    usd_rate: USD_RATES[from],
    usdRate: USD_RATES[from],

    quoted_xlm_amount: quotedXlmAmount,
    quotedXlmAmount: quotedXlmAmount,
    fiat_amount_cents: computedFiatCents,
    fiatAmountCents: computedFiatCents,
    fiat_amount_usd:
      computedFiatCents !== null ? computedFiatCents / 100 : amount !== null ? amount * USD_RATES[from] : null,
    fiatAmountUsd:
      computedFiatCents !== null ? computedFiatCents / 100 : amount !== null ? amount * USD_RATES[from] : null,

    status: "locked",

    created_at: createdAt,
    createdAt,
    locked_at: createdAt,
    lockedAt: createdAt,
    issued_at: createdAt,
    issuedAt: createdAt,
    expires_at: expiresAt,
    expiresAt,
    expiry: expiresAt,

    ttl: ttlSeconds,
    ttl_seconds: ttlSeconds,
    ttlSeconds,
  };

  lockStore.set(id, lock);
  lockStore.set(token, lock);
  return lock;
}

export function getLock(idOrToken: string): ExchangeRateLock | undefined {
  return lockStore.get(idOrToken);
}

export function getLocksByWallet(wallet: string): ExchangeRateLock[] {
  const result: ExchangeRateLock[] = [];
  const seen = new Set<string>();
  for (const lock of lockStore.values()) {
    if (lock.wallet === wallet && !seen.has(lock.id)) {
      seen.add(lock.id);
      result.push(lock);
    }
  }
  return result;
}

export function listLocks(): ExchangeRateLock[] {
  const result: ExchangeRateLock[] = [];
  const seen = new Set<string>();
  for (const lock of lockStore.values()) {
    if (!seen.has(lock.id)) {
      seen.add(lock.id);
      result.push(lock);
    }
  }
  return result;
}

export function deleteLock(idOrToken: string): boolean {
  const lock = lockStore.get(idOrToken);
  if (!lock) return false;
  lockStore.delete(lock.id);
  lockStore.delete(lock.lock_token);
  return true;
}

export function expireLock(idOrToken: string): ExchangeRateLock | null {
  const lock = lockStore.get(idOrToken);
  if (!lock) return null;
  lock.status = "expired";
  return lock;
}

export function consumeLock(idOrToken: string): ExchangeRateLock | null {
  const lock = lockStore.get(idOrToken);
  if (!lock) return null;
  lock.status = "consumed";
  return lock;
}

export function resetStore(): void {
  lockStore.clear();
  counter = 0;
  // re-seed (none by default)
  for (const [k, v] of Object.entries(SEED_LOCKS)) {
    lockStore.set(k, v);
  }
}

export function resetLocks(): void {
  resetStore();
}

export function reset(): void {
  resetStore();
}

// Back-compat aliases for store function names
export { createLock as lockRate };
export { createLock as lockExchangeRate };
export { createLock as createExchangeRateLock };
export { createLock as createWalletExchangeRateLock };
export { getLock as getExchangeRateLock };
export { getLock as getLockById };
export { getLock as getLockByToken };

// Exported error classes for consistency
export class WalletNotFoundError extends Error {}
export class InvalidCurrencyError extends Error {}
export class LockNotFoundError extends Error {}
export class LockExpiredError extends Error {}
export class LockConsumedError extends Error {}

// Re-export rates
export { SUPPORTED_CURRENCIES, USD_RATES } from "./rates";
