/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { POST } from "../route";
import { buildMigrationPreview } from "../preview";
import type { SubscriptionTier } from "../types";

function postReq(body: unknown) {
  return new NextRequest("http://localhost/api/routes-f/subscription-tier-migration-preview", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

describe("buildMigrationPreview", () => {
  const basic: SubscriptionTier = {
    tier_id: "a",
    creator_id: "c",
    name: "Basic",
    price_usdc: 5,
    benefits: ["Ad-free", "Badge"],
    active: true,
  };
  const premium: SubscriptionTier = {
    tier_id: "b",
    creator_id: "c",
    name: "Premium",
    price_usdc: 15,
    benefits: ["Ad-free", "Badge", "Emotes"],
    active: true,
  };

  it("classifies an upgrade and lists gained benefits", () => {
    const result = buildMigrationPreview(basic, premium);
    expect(result.direction).toBe("upgrade");
    expect(result.price_diff_usdc).toBe(10);
    expect(result.benefits_gained).toEqual(["Emotes"]);
    expect(result.benefits_lost).toEqual([]);
  });

  it("classifies a downgrade and lists lost benefits", () => {
    const result = buildMigrationPreview(premium, basic);
    expect(result.direction).toBe("downgrade");
    expect(result.price_diff_usdc).toBe(-10);
    expect(result.benefits_gained).toEqual([]);
    expect(result.benefits_lost).toEqual(["Emotes"]);
  });

  it("classifies a same-price move as lateral", () => {
    const sameLevel: SubscriptionTier = { ...basic, tier_id: "a2", benefits: ["Ad-free", "Discord role"] };
    const result = buildMigrationPreview(basic, sameLevel);
    expect(result.direction).toBe("lateral");
    expect(result.price_diff_usdc).toBe(0);
    expect(result.benefits_gained).toEqual(["Discord role"]);
    expect(result.benefits_lost).toEqual(["Badge"]);
  });
});

describe("POST /api/routes-f/subscription-tier-migration-preview", () => {
  it("400 — all fields are required", async () => {
    expect((await POST(postReq({}))).status).toBe(400);
    expect((await POST(postReq({ creator_id: "creator-alpha" }))).status).toBe(400);
    expect(
      (await POST(postReq({ creator_id: "creator-alpha", current_tier_id: "tier_alpha_basic" }))).status
    ).toBe(400);
  });

  it("400 — current and target tier must differ", async () => {
    const res = await POST(
      postReq({
        creator_id: "creator-alpha",
        current_tier_id: "tier_alpha_basic",
        target_tier_id: "tier_alpha_basic",
      })
    );
    expect(res.status).toBe(400);
  });

  it("404 — unknown current_tier_id", async () => {
    const res = await POST(
      postReq({ creator_id: "creator-alpha", current_tier_id: "nope", target_tier_id: "tier_alpha_premium" })
    );
    expect(res.status).toBe(404);
  });

  it("404 — unknown target_tier_id", async () => {
    const res = await POST(
      postReq({ creator_id: "creator-alpha", current_tier_id: "tier_alpha_basic", target_tier_id: "nope" })
    );
    expect(res.status).toBe(404);
  });

  it("200 — previews an upgrade from Basic to Premium", async () => {
    const res = await POST(
      postReq({
        creator_id: "creator-alpha",
        current_tier_id: "tier_alpha_basic",
        target_tier_id: "tier_alpha_premium",
      })
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.direction).toBe("upgrade");
    expect(body.price_diff_usdc).toBe(10);
    expect(body.benefits_gained).toEqual(["Custom emotes", "Priority chat color"]);
  });

  it("a tier from a different creator is treated as unknown", async () => {
    const res = await POST(
      postReq({
        creator_id: "creator-alpha",
        current_tier_id: "tier_alpha_basic",
        target_tier_id: "tier_beta_basic",
      })
    );
    expect(res.status).toBe(404);
  });
});
