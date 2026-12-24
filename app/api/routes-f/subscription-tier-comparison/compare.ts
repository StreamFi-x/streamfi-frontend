import type { SubscriptionTier, ComparisonEntry } from "./types";

/**
 * Sort tiers by price ascending, and for each tier compute which benefits
 * it adds over the previous (next cheapest) tier — so a comparison table can
 * highlight what a viewer gains by upgrading one step at a time.
 */
export function buildComparison(tiers: SubscriptionTier[]): ComparisonEntry[] {
  const sorted = [...tiers].sort((a, b) => a.price_usdc - b.price_usdc);

  let previousBenefits = new Set<string>();
  const entries: ComparisonEntry[] = sorted.map((tier) => {
    const added_benefits = tier.benefits.filter((b) => !previousBenefits.has(b));
    previousBenefits = new Set(tier.benefits);
    return {
      tier_id: tier.tier_id,
      name: tier.name,
      price_usdc: tier.price_usdc,
      benefits: tier.benefits,
      added_benefits,
    };
  });

  return entries;
}
