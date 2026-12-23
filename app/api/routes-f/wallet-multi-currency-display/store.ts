import type { CurrencyBalance, CurrencyCode, WalletMultiCurrencyDisplay } from "./types";

export const SUPPORTED_CURRENCIES: CurrencyCode[] = ["XLM", "USDC", "BTC", "ETH"];

// Static USD rates (1 unit of currency = usd_rate USD)
export const USD_RATES: Record<CurrencyCode, number> = {
  XLM: 0.11,
  USDC: 1.0,
  BTC: 67000,
  ETH: 3500,
};

export interface SeedWalletBalances {
  [currency: string]: number;
}

export const SEED_BALANCES: Record<string, Record<CurrencyCode, number>> = {
  GVIEWERALPHA: { XLM: 150.5, USDC: 42.1, BTC: 0.002, ETH: 0.04 },
  GVIEWERBETA: { XLM: 12.25, USDC: 0, BTC: 0, ETH: 0 },
  GVIEWERGAMMA: { XLM: 0, USDC: 310.75, BTC: 0.004, ETH: 0.08 },
  GVIEWERDELTA: { XLM: 9999.99, USDC: 1250.4, BTC: 0.15, ETH: 2.5 },
};

export function computeBalances(
  wallet: string,
  currencies?: CurrencyCode[]
): WalletMultiCurrencyDisplay | null {
  const seed = SEED_BALANCES[wallet];
  if (!seed) return null;

  const selected = (currencies && currencies.length > 0 ? currencies : SUPPORTED_CURRENCIES)
    .filter((c) => SUPPORTED_CURRENCIES.includes(c));

  const balances: CurrencyBalance[] = selected.map((currency) => {
    const balance = seed[currency] ?? 0;
    return {
      currency,
      balance,
      usd_value: Number((balance * USD_RATES[currency]).toFixed(8)),
    };
  });

  const total_usd = Number(
    balances.reduce((sum, b) => sum + b.usd_value, 0).toFixed(8)
  );

  return {
    wallet,
    balances,
    total_usd,
    currencies: selected,
    cached_at: new Date().toISOString(),
  };
}

export function listCurrencies(): CurrencyCode[] {
  return [...SUPPORTED_CURRENCIES];
}
