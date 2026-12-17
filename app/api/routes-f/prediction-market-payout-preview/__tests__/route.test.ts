import { NextRequest } from "next/server";
import { POST } from "../route";
import { resetSeedData } from "../../stream-prediction-resolve/seedData";
import type { PayoutPreview } from "../types";

function makePost(body: unknown): NextRequest {
  return new NextRequest(
    "http://localhost/api/routes-f/prediction-market-payout-preview",
    {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "Content-Type": "application/json" },
    }
  );
}

describe("POST /api/routes-f/prediction-market-payout-preview", () => {
  beforeEach(() => {
    resetSeedData();
  });

  it("previews payouts proportionally distributed to winners", async () => {
    // prediction_locked_1: Yes pot = 300 (viewer_1: 200, viewer_2: 100), No pot = 150 (viewer_3)
    // winningOutcome = "Yes" -> losing pot 150 distributed proportional to winning stakes
    // viewer_1 share = 200/300 -> payout = 200 + (200/300)*150 = 200 + 100 = 300
    // viewer_2 share = 100/300 -> payout = 100 + (100/300)*150 = 100 + 50 = 150
    const res = await POST(
      makePost({
        prediction_id: "prediction_locked_1",
        winning_outcome: "Yes",
      })
    );
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.prediction_id).toBe("prediction_locked_1");
    expect(body.winning_outcome).toBe("Yes");
    expect(body.payouts).toHaveLength(2);

    const v1Payout = body.payouts.find((p: PayoutPreview) => p.viewer_id === "viewer_1");
    const v2Payout = body.payouts.find((p: PayoutPreview) => p.viewer_id === "viewer_2");

    expect(v1Payout.points_staked).toBe(200);
    expect(v1Payout.points_paid).toBe(300);

    expect(v2Payout.points_staked).toBe(100);
    expect(v2Payout.points_paid).toBe(150);

    expect(body.total_winning_pot).toBe(300);
    expect(body.total_losing_pot).toBe(150);
    expect(body.total_payout).toBe(450);
  });

  it("total payout equals full pot (winning + losing stakes)", async () => {
    const res = await POST(
      makePost({
        prediction_id: "prediction_locked_1",
        winning_outcome: "Yes",
      })
    );
    expect(res.status).toBe(200);
    const body = await res.json();

    const totalPaid = body.payouts.reduce((sum: number, p: PayoutPreview) => sum + p.points_paid, 0);
    expect(totalPaid).toBe(450); // 300 (Yes pot) + 150 (No pot)
  });

  it("returns empty payouts when nobody staked on the winning outcome", async () => {
    const res = await POST(
      makePost({
        prediction_id: "prediction_no_winners",
        winning_outcome: "Yes",
      })
    );
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.payouts).toHaveLength(0);
    expect(body.total_winning_pot).toBe(0);
    expect(body.total_losing_pot).toBe(100); // viewer_1 staked on "No"
    expect(body.total_payout).toBe(0);
  });

  it("handles prediction with no stakes at all", async () => {
    const res = await POST(
      makePost({
        prediction_id: "prediction_no_stakes",
        winning_outcome: "Yes",
      })
    );
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.payouts).toHaveLength(0);
    expect(body.total_winning_pot).toBe(0);
    expect(body.total_losing_pot).toBe(0);
    expect(body.total_payout).toBe(0);
  });

  it("previews different winning outcomes independently", async () => {
    // Test previewing "No" instead of "Yes" on same prediction
    const res = await POST(
      makePost({
        prediction_id: "prediction_locked_1",
        winning_outcome: "No",
      })
    );
    expect(res.status).toBe(200);
    const body = await res.json();

    // No pot = 150 (viewer_3), Yes pot = 300 (viewers 1 & 2)
    // viewer_3 payout = 150 + (150/150)*300 = 150 + 300 = 450
    expect(body.payouts).toHaveLength(1);
    const v3Payout = body.payouts[0];
    expect(v3Payout.viewer_id).toBe("viewer_3");
    expect(v3Payout.points_staked).toBe(150);
    expect(v3Payout.points_paid).toBe(450);
    expect(body.total_winning_pot).toBe(150);
    expect(body.total_losing_pot).toBe(300);
  });

  it("does not modify any state (read-only)", async () => {
    const res1 = await POST(
      makePost({
        prediction_id: "prediction_locked_1",
        winning_outcome: "Yes",
      })
    );
    const body1 = await res1.json();

    const res2 = await POST(
      makePost({
        prediction_id: "prediction_locked_1",
        winning_outcome: "Yes",
      })
    );
    const body2 = await res2.json();

    expect(body1).toEqual(body2);
  });

  it("returns 404 for an unknown prediction_id", async () => {
    const res = await POST(
      makePost({
        prediction_id: "does_not_exist",
        winning_outcome: "Yes",
      })
    );
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error).toContain("not found");
  });

  it("returns 409 when the prediction is still open (not yet locked)", async () => {
    const res = await POST(
      makePost({
        prediction_id: "prediction_open_1",
        winning_outcome: "Yes",
      })
    );
    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.error).toContain("locked");
  });

  it("returns 409 when the prediction has already been resolved", async () => {
    const res = await POST(
      makePost({
        prediction_id: "prediction_already_resolved",
        winning_outcome: "Yes",
      })
    );
    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.error).toContain("locked");
  });

  it("returns 409 when the prediction is cancelled", async () => {
    const res = await POST(
      makePost({
        prediction_id: "prediction_cancelled",
        winning_outcome: "Yes",
      })
    );
    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.error).toContain("locked");
  });

  it("returns 400 when winning_outcome is not one of the prediction's outcomes", async () => {
    const res = await POST(
      makePost({
        prediction_id: "prediction_locked_1",
        winning_outcome: "Maybe",
      })
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("not one of this prediction's outcomes");
  });

  it("returns 400 when prediction_id is missing", async () => {
    const res = await POST(
      makePost({ winning_outcome: "Yes" })
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("prediction_id");
  });

  it("returns 400 when winning_outcome is missing", async () => {
    const res = await POST(
      makePost({ prediction_id: "prediction_locked_1" })
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("winning_outcome");
  });

  it("returns 400 when prediction_id is not a string", async () => {
    const res = await POST(
      makePost({ prediction_id: 123, winning_outcome: "Yes" })
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 when winning_outcome is not a string", async () => {
    const res = await POST(
      makePost({ prediction_id: "prediction_locked_1", winning_outcome: 123 })
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 on malformed JSON body", async () => {
    const badRequest = new NextRequest(
      "http://localhost/api/routes-f/prediction-market-payout-preview",
      {
        method: "POST",
        body: "not json",
        headers: { "Content-Type": "application/json" },
      }
    );
    const res = await POST(badRequest);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("invalid JSON");
  });

  it("includes prediction metadata in the response", async () => {
    const res = await POST(
      makePost({
        prediction_id: "prediction_locked_1",
        winning_outcome: "Yes",
      })
    );
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.prediction_id).toBe("prediction_locked_1");
    expect(body.winning_outcome).toBe("Yes");
    expect(body.payouts).toBeDefined();
    expect(body.total_winning_pot).toBeDefined();
    expect(body.total_losing_pot).toBeDefined();
    expect(body.total_payout).toBeDefined();
  });
});
