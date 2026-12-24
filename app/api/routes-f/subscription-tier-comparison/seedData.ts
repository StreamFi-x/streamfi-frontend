import type { SubscriptionTier } from "./types";

// Deterministic seed tiers, including a retired (inactive) tier per creator
// to exercise active-only filtering.
export const subscriptionTierStore: SubscriptionTier[] = [
  {
    tier_id: "tier_alpha_basic",
    creator_id: "creator-alpha",
    name: "Basic",
    price_usdc: 5,
    benefits: ["Ad-free viewing", "Subscriber badge"],
    active: true,
  },
  {
    tier_id: "tier_alpha_premium",
    creator_id: "creator-alpha",
    name: "Premium",
    price_usdc: 15,
    benefits: ["Ad-free viewing", "Subscriber badge", "Custom emotes", "Priority chat color"],
    active: true,
  },
  {
    tier_id: "tier_alpha_legacy",
    creator_id: "creator-alpha",
    name: "Legacy VIP",
    price_usdc: 25,
    benefits: ["Ad-free viewing", "Legacy badge"],
    active: false,
  },
  {
    tier_id: "tier_beta_basic",
    creator_id: "creator-beta",
    name: "Supporter",
    price_usdc: 8,
    benefits: ["Ad-free viewing", "Subscriber badge"],
    active: true,
  },
];

export function getActiveTiersForCreator(creator_id: string): SubscriptionTier[] {
  return subscriptionTierStore.filter((t) => t.creator_id === creator_id && t.active);
}
