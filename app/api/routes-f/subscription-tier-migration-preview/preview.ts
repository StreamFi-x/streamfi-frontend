import type { SubscriptionTier, MigrationDirection } from "./types";

export function buildMigrationPreview(current: SubscriptionTier, target: SubscriptionTier) {
  const currentBenefits = new Set(current.benefits);
  const targetBenefits = new Set(target.benefits);

  const benefits_gained = target.benefits.filter((b) => !currentBenefits.has(b));
  const benefits_lost = current.benefits.filter((b) => !targetBenefits.has(b));

  const price_diff_usdc = Number((target.price_usdc - current.price_usdc).toFixed(2));

  let direction: MigrationDirection = "lateral";
  if (target.price_usdc > current.price_usdc) {direction = "upgrade";}
  else if (target.price_usdc < current.price_usdc) {direction = "downgrade";}

  return { direction, price_diff_usdc, benefits_gained, benefits_lost };
}
