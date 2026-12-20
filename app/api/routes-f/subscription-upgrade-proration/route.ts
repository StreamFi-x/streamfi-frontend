import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { validateBody } from "@/app/api/routes-f/_lib/validate";

export const subscriptionUpgradeTierPrices: Record<string, number> = {
  basic: 5,
  standard: 10,
  premium: 20,
  tier_alpha_basic: 5,
  tier_alpha_premium: 20,
  tier_beta_basic: 5,
};

const prorationSchema = z
  .object({
    subscription_id: z.string().trim().min(1).optional(),
    current_tier_id: z.string().trim().min(1).optional(),
    current_tier: z.string().trim().min(1).optional(),
    target_tier_id: z.string().trim().min(1).optional(),
    target_tier: z.string().trim().min(1).optional(),
    new_tier_id: z.string().trim().min(1).optional(),
    from_tier: z.string().trim().min(1).optional(),
    to_tier: z.string().trim().min(1).optional(),
    days_remaining: z.number().finite().int().min(0).max(366).optional(),
    remaining_days: z.number().finite().int().min(0).max(366).optional(),
    billing_cycle_days: z.number().finite().int().min(1).max(366).optional(),
    days_in_cycle: z.number().finite().int().min(1).max(366).optional(),
    current_price: z.number().finite().nonnegative().optional(),
    target_price: z.number().finite().nonnegative().optional(),
  })
  .passthrough();

export function calculateUpgradeProration(input: {
  currentTier: string;
  targetTier: string;
  daysRemaining: number;
  billingCycleDays: number;
}) {
  const currentPrice = subscriptionUpgradeTierPrices[input.currentTier];
  const targetPrice = subscriptionUpgradeTierPrices[input.targetTier];
  if (currentPrice === undefined || targetPrice === undefined) {
    return null;
  }
  if (targetPrice <= currentPrice) {
    return null;
  }

  const unusedCredit = Number(
    ((currentPrice * input.daysRemaining) / input.billingCycleDays).toFixed(2)
  );
  const upgradeCharge = Number(
    ((targetPrice * input.daysRemaining) / input.billingCycleDays).toFixed(2)
  );
  const amountDue = Number((upgradeCharge - unusedCredit).toFixed(2));

  return {
    unused_credit: unusedCredit,
    upgrade_charge: upgradeCharge,
    amount_due: amountDue,
    currency: "USD",
  };
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const result = await validateBody(req, prorationSchema);
  if (result instanceof NextResponse) return result;

  const body = result.data;
  const currentTier =
    body.current_tier_id ?? body.current_tier ?? body.from_tier ?? "basic";
  const targetTier =
    body.target_tier_id ?? body.target_tier ?? body.new_tier_id ?? body.to_tier;
  const daysRemaining = body.days_remaining ?? body.remaining_days;
  const billingCycleDays = body.billing_cycle_days ?? body.days_in_cycle ?? 30;

  if (body.current_price !== undefined || body.target_price !== undefined) {
    if (daysRemaining === undefined) {
      return NextResponse.json(
        { error: "days_remaining is required" },
        { status: 400 }
      );
    }
    if (body.current_price === undefined || body.target_price === undefined) {
      return NextResponse.json(
        { error: "current_price and target_price are required together" },
        { status: 400 }
      );
    }
    if (body.target_price <= body.current_price) {
      return NextResponse.json(
        { error: "Target price must be higher than the current price" },
        { status: 400 }
      );
    }
    const unusedCredit = Number(
      ((body.current_price * daysRemaining) / billingCycleDays).toFixed(2)
    );
    const upgradeCharge = Number(
      ((body.target_price * daysRemaining) / billingCycleDays).toFixed(2)
    );
    return NextResponse.json({
      subscription_id: body.subscription_id,
      days_remaining: daysRemaining,
      billing_cycle_days: billingCycleDays,
      unused_credit: unusedCredit,
      upgrade_charge: upgradeCharge,
      amount_due: Number((upgradeCharge - unusedCredit).toFixed(2)),
      currency: "USD",
    });
  }

  if (!targetTier) {
    return NextResponse.json(
      { error: "target_tier_id is required" },
      { status: 400 }
    );
  }
  if (daysRemaining === undefined) {
    return NextResponse.json(
      { error: "days_remaining is required" },
      { status: 400 }
    );
  }

  const proration = calculateUpgradeProration({
    currentTier,
    targetTier,
    daysRemaining,
    billingCycleDays,
  });
  if (!proration) {
    if (
      subscriptionUpgradeTierPrices[currentTier] === undefined ||
      subscriptionUpgradeTierPrices[targetTier] === undefined
    ) {
      return NextResponse.json(
        { error: "Unknown subscription tier" },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { error: "Target tier must be higher than the current tier" },
      { status: 400 }
    );
  }

  return NextResponse.json(
    {
      subscription_id: body.subscription_id,
      current_tier_id: currentTier,
      target_tier_id: targetTier,
      days_remaining: daysRemaining,
      billing_cycle_days: billingCycleDays,
      ...proration,
    },
    { status: 200 }
  );
}
