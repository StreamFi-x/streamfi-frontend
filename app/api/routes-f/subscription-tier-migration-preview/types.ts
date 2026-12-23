export interface SubscriptionTier {
  tier_id: string;
  creator_id: string;
  name: string;
  price_usdc: number;
  benefits: string[];
  active: boolean;
}

export type MigrationDirection = "upgrade" | "downgrade" | "lateral";

export interface MigrationPreviewRequest {
  creator_id: string;
  current_tier_id: string;
  target_tier_id: string;
}

export interface MigrationPreviewResponse {
  creator_id: string;
  current_tier_id: string;
  target_tier_id: string;
  direction: MigrationDirection;
  price_diff_usdc: number;
  benefits_gained: string[];
  benefits_lost: string[];
}
