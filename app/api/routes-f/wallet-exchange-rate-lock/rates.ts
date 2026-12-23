import type { CurrencyCode } from "./types";

export const SUPPORTED_CURRENCIES: CurrencyCode[] = ["XLM", "USDC", "BTC", "ETH"];

export const USD_RATES: Record<CurrencyCode, number> = {
  XLM: 0.11,
  USDC: 1.0,
  BTC: 67000,
  ETH: 3500,
};

export function isSupportedCurrency(value: unknown): value is CurrencyCode {
  return (
    typeof value === "string" &&
    (SUPPORTED_CURRENCIES as string[]).includes(value.toUpperCase())
  );
}

export function normalizeCurrency(value: unknown, fallback: CurrencyCode): CurrencyCode {
  if (isSupportedCurrency(value)) return value.toUpperCase() as CurrencyCode;
  return fallback;
}

export function crossRate(from: CurrencyCode, to: CurrencyCode): number {
  return USD_RATES[from] / USD_RATES[to];
}

export function convert(amount: number, from: CurrencyCode, to: CurrencyCode): number {
  return amount * crossRate(from, to);
}
