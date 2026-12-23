/**
 * Types for wallet-multi-currency-display API route.
 */

export type CurrencyCode = "XLM" | "USDC" | "BTC" | "ETH";

export interface CurrencyBalance {
  currency: CurrencyCode;
  balance: number;
  usd_value: number;
}

export interface WalletMultiCurrencyDisplay {
  wallet: string;
  balances: CurrencyBalance[];
  total_usd: number;
  currencies: CurrencyCode[];
  cached_at?: string;
}

export interface WalletMultiCurrencyDisplayRequest {
  wallet?: string;
  address?: string;
  public_key?: string;
  publicKey?: string;
  account?: string;
  id?: string;
  currencies?: string[] | string;
  amount?: number;
  from?: CurrencyCode;
}
