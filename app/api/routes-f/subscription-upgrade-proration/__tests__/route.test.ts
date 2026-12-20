/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { POST, calculateUpgradeProration } from "../route";

function makeRequest(body: unknown): NextRequest {
  return new NextRequest(
    "http://localhost/api/routes-f/subscription-upgrade-proration",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}

describe("POST /api/routes-f/subscription-upgrade-proration", () => {
  it("calculates an upgrade proration", async () => {
    const res = await POST(
      makeRequest({
        subscription_id: "subscription-1",
        current_tier_id: "basic",
        target_tier_id: "premium",
        days_remaining: 15,
        billing_cycle_days: 30,
      })
    );

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual(
      expect.objectContaining({
        current_tier_id: "basic",
        target_tier_id: "premium",
        unused_credit: 2.5,
        upgrade_charge: 10,
        amount_due: 7.5,
      })
    );
  });

  it("rejects a downgrade or same-tier upgrade", async () => {
    const res = await POST(
      makeRequest({
        current_tier_id: "premium",
        target_tier_id: "basic",
        days_remaining: 15,
      })
    );
    expect(res.status).toBe(400);
  });

  it("rejects missing required fields", async () => {
    const res = await POST(makeRequest({ current_tier_id: "basic" }));
    expect(res.status).toBe(400);
  });

  it("rejects invalid JSON", async () => {
    const req = new NextRequest(
      "http://localhost/api/routes-f/subscription-upgrade-proration",
      { method: "POST", body: "not-json" }
    );
    expect((await POST(req)).status).toBe(400);
  });

  it("supports explicit prices", async () => {
    const res = await POST(
      makeRequest({
        current_price: 10,
        target_price: 25,
        days_remaining: 10,
        billing_cycle_days: 30,
      })
    );
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual(
      expect.objectContaining({
        unused_credit: 3.33,
        upgrade_charge: 8.33,
        amount_due: 5,
      })
    );
  });

  it("calculates known tiers without mutating input", () => {
    expect(
      calculateUpgradeProration({
        currentTier: "basic",
        targetTier: "standard",
        daysRemaining: 30,
        billingCycleDays: 30,
      })
    ).toEqual({
      unused_credit: 5,
      upgrade_charge: 10,
      amount_due: 5,
      currency: "USD",
    });
  });
});
