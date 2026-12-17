/**
 * POST /api/routes-f/prediction-market-payout-preview
 * Preview how payouts would be distributed if a specific outcome were
 * declared as the winner. Does not modify any state; purely a read operation
 * for viewers or moderators to understand the potential payout distribution.
 *
 * The prediction must be locked to preview payouts.
 */
import { NextRequest, NextResponse } from "next/server";
import type { PayoutPreviewBody, PayoutPreviewResponse } from "./types";
import {
  previewPayouts,
  PredictionNotFoundError,
  PreviewNotAvailableError,
  InvalidWinningOutcomeError,
} from "./store";

export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: PayoutPreviewBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid JSON body" }, { status: 400 });
  }

  const { prediction_id, winning_outcome } = body;

  if (!prediction_id || typeof prediction_id !== "string") {
    return NextResponse.json(
      { error: "prediction_id is required" },
      { status: 400 }
    );
  }
  if (!winning_outcome || typeof winning_outcome !== "string") {
    return NextResponse.json(
      { error: "winning_outcome is required" },
      { status: 400 }
    );
  }

  try {
    const { prediction, payouts, totalWinningPot, totalLosingPot } = previewPayouts(
      prediction_id,
      winning_outcome
    );

    const totalPayout = payouts.reduce((sum, p) => sum + p.points_paid, 0);

    return NextResponse.json(
      {
        prediction_id,
        winning_outcome,
        payouts,
        total_winning_pot: totalWinningPot,
        total_losing_pot: totalLosingPot,
        total_payout: totalPayout,
      } satisfies PayoutPreviewResponse,
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof PredictionNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof InvalidWinningOutcomeError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof PreviewNotAvailableError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    throw error;
  }
}
