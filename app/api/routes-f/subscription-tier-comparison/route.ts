/**
 * GET /api/routes-f/subscription-tier-comparison?creator_id=<id>
 *
 * Returns a creator's active subscription tiers, cheapest first, with each
 * tier's benefits plus the benefits it adds on top of the next cheapest
 * tier — so a pricing page can render a side-by-side comparison table.
 */
import { NextRequest, NextResponse } from "next/server";
import { getActiveTiersForCreator } from "./seedData";
import { buildComparison } from "./compare";
import type { ComparisonResponse } from "./types";

export async function GET(req: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(req.url);
  const creator_id = searchParams.get("creator_id");

  if (!creator_id) {
    return NextResponse.json({ error: "creator_id is required" }, { status: 400 });
  }

  const tiers = getActiveTiersForCreator(creator_id);
  if (tiers.length === 0) {
    return NextResponse.json({ creator_id, tiers: [] } satisfies ComparisonResponse);
  }

  return NextResponse.json({
    creator_id,
    tiers: buildComparison(tiers),
  } satisfies ComparisonResponse);
}
