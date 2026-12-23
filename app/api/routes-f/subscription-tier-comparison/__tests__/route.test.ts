/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { GET } from "../route";
import { buildComparison } from "../compare";
import type { SubscriptionTier } from "../types";

function makeReq(query: string): NextRequest {
  return new NextRequest(`http://localhost/api/routes-f/subscription-tier-comparison${query}`);
}

describe("buildComparison", () => {
  it("sorts tiers by price ascending", () => {
    const tiers: SubscriptionTier[] = [
      { tier_id: "b", creator_id: "c", name: "B", price_usdc: 15, benefits: ["x"], active: true },
      { tier_id: "a", creator_id: "c", name: "A", price_usdc: 5, benefits: ["x"], active: true },
    ];
    const result = buildComparison(tiers);
    expect(result.map((t) => t.tier_id)).toEqual(["a", "b"]);
  });

  it("the cheapest tier's added_benefits equal all of its own benefits", () => {
    const tiers: SubscriptionTier[] = [
      { tier_id: "a", creator_id: "c", name: "A", price_usdc: 5, benefits: ["Ad-free", "Badge"], active: true },
    ];
    const result = buildComparison(tiers);
    expect(result[0].added_benefits).toEqual(["Ad-free", "Badge"]);
  });

  it("a higher tier only lists benefits not already in the cheaper tier as added", () => {
    const tiers: SubscriptionTier[] = [
      { tier_id: "a", creator_id: "c", name: "A", price_usdc: 5, benefits: ["Ad-free", "Badge"], active: true },
      {
        tier_id: "b",
        creator_id: "c",
        name: "B",
        price_usdc: 15,
        benefits: ["Ad-free", "Badge", "Emotes"],
        active: true,
      },
    ];
    const result = buildComparison(tiers);
    expect(result[1].added_benefits).toEqual(["Emotes"]);
  });
});

describe("GET /api/routes-f/subscription-tier-comparison", () => {
  it("400 — creator_id is required", async () => {
    const res = await GET(makeReq(""));
    expect(res.status).toBe(400);
  });

  it("returns an empty tier list for a creator with no active tiers", async () => {
    const res = await GET(makeReq("?creator_id=nobody"));
    expect(res.status).toBe(200);
    expect((await res.json()).tiers).toEqual([]);
  });

  it("returns only active tiers for a known creator, cheapest first", async () => {
    const res = await GET(makeReq("?creator_id=creator-alpha"));
    const body = await res.json();
    expect(body.tiers.map((t: { name: string }) => t.name)).toEqual(["Basic", "Premium"]);
  });

  it("each tier in the response includes added_benefits", async () => {
    const res = await GET(makeReq("?creator_id=creator-alpha"));
    const body = await res.json();
    for (const tier of body.tiers) {
      expect(Array.isArray(tier.added_benefits)).toBe(true);
    }
  });
});
