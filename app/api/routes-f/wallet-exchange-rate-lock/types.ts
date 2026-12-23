/**
 * Types for wallet-exchange-rate-lock API route.
 */

export type CurrencyCode = "XLM" | "USDC" | "BTC" | "ETH";

export type LockStatus = "issued" | "locked" | "consumed" | "expired";

export interface WalletExchangeRateLockRequest {
  wallet?: string;
  address?: string;
  public_key?: string;
  publicKey?: string;
  account?: string;
  id?: string;
  wallet_id?: string;
  walletId?: string;
  user_id?: string;
  userId?: string;

  from?: CurrencyCode | string;
  to?: CurrencyCode | string;
  fromCurrency?: CurrencyCode | string;
  toCurrency?: CurrencyCode | string;
  from_currency?: CurrencyCode | string;
  to_currency?: CurrencyCode | string;
  source?: CurrencyCode | string;
  target?: CurrencyCode | string;
  asset?: CurrencyCode | string;
  base?: CurrencyCode | string;
  quote?: CurrencyCode | string;

  amount?: number;
  value?: number;
  quantity?: number;

  fiat_amount_cents?: number;
  fiatAmountCents?: number;

  creator_id?: string;
  creatorId?: string;
  destinationPublicKey?: string;
  destination_public_key?: string;

  ttl?: number;
  ttlSeconds?: number;
  ttl_seconds?: number;
  duration?: number;
  lockDuration?: number;
  lock_duration?: number;
  expires_in?: number;
  expiresIn?: number;

  rate?: number;
  locked_rate?: number;
  lockedRate?: number;
}

export interface ExchangeRateLock {
  id: string;
  lock_id: string;
  lockId: string;
  lock_token: string;
  lockToken: string;
  token: string;
  quote_token: string;
  quoteToken: string;
  quote_id: string;
  quoteId: string;

  wallet: string;

  from: CurrencyCode;
  to: CurrencyCode;
  from_currency: CurrencyCode;
  to_currency: CurrencyCode;
  fromCurrency: CurrencyCode;
  toCurrency: CurrencyCode;
  source: CurrencyCode;
  target: CurrencyCode;
  base_currency: CurrencyCode;
  quote_currency: CurrencyCode;
  baseCurrency: CurrencyCode;
  quoteCurrency: CurrencyCode;

  amount: number | null;
  value: number | null;
  quantity: number | null;

  rate: number;
  locked_rate: number;
  lockedRate: number;
  quoted_rate: number;
  quotedRate: number;
  exchange_rate: number;
  exchangeRate: number;
  usd_rate: number;
  usdRate: number;

  quoted_xlm_amount: number | null;
  quotedXlmAmount: number | null;
  fiat_amount_cents: number | null;
  fiatAmountCents: number | null;
  fiat_amount_usd: number | null;
  fiatAmountUsd: number | null;

  status: LockStatus;

  created_at: string;
  createdAt: string;
  locked_at: string;
  lockedAt: string;
  issued_at: string;
  issuedAt: string;
  expires_at: string;
  expiresAt: string;
  expiry: string;

  ttl: number;
  ttl_seconds: number;
  ttlSeconds: number;
}

export interface WalletExchangeRateLockResponse {
  success: boolean;
  lock: ExchangeRateLock;
  lock_id: string;
  lock_token: string;
  rate: number;
  expires_at: string;
}
