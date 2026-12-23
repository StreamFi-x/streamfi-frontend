export interface SubscriptionTier {
  tier_id: string;
  creator_id: string;
  name: string;
  price_usdc: number;
  benefits: string[];
  active: boolean;
}

export interface ComparisonEntry {
  tier_id: string;
  name: string;
  price_usdc: number;
  benefits: string[];
  added_benefits: string[];
}

export interface ComparisonResponse {
  creator_id: string;
  tiers: ComparisonEntry[];
}
