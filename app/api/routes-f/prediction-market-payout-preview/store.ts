import type { PayoutPreview, Prediction } from "./types";
import { predictionStore, predictionStakes } from "../stream-prediction-resolve/seedData";

export class PredictionNotFoundError extends Error {}
export class InvalidWinningOutcomeError extends Error {}
export class PreviewNotAvailableError extends Error {}

export interface PayoutPreviewResult {
  prediction: Prediction;
  payouts: PayoutPreview[];
  totalWinningPot: number;
  totalLosingPot: number;
}

/**
 * Previews payouts for a prediction if a given outcome were to win.
 * Does not modify any state — purely a read operation.
 *
 * Payout formula per winning stake (same as in resolvePrediction):
 *   payout = stake + stake * (losingPot / winningPot)
 *
 * Returns the prediction, the list of payouts per viewer, and the
 * total winning/losing pots.
 *
 * The prediction must exist and be in a "locked" state to preview payouts.
 * The winning_outcome must be one of the prediction's outcomes.
 */
export function previewPayouts(
  predictionId: string,
  winningOutcome: string
): PayoutPreviewResult {
  const prediction = predictionStore.get(predictionId);
  if (!prediction) {
    throw new PredictionNotFoundError(`prediction '${predictionId}' not found`);
  }

  if (prediction.status !== "locked") {
    throw new PreviewNotAvailableError(
      `payouts can only be previewed for locked predictions (current status: '${prediction.status}')`
    );
  }

  const outcomeExists = prediction.outcomes.some((o) => o.label === winningOutcome);
  if (!outcomeExists) {
    throw new InvalidWinningOutcomeError(
      `winningOutcome '${winningOutcome}' is not one of this prediction's outcomes`
    );
  }

  const stakes = predictionStakes.get(predictionId) ?? [];
  const winningStakes = stakes.filter((s) => s.outcome_label === winningOutcome);
  const losingStakes = stakes.filter((s) => s.outcome_label !== winningOutcome);

  const winningPot = winningStakes.reduce((sum, s) => sum + s.points, 0);
  const losingPot = losingStakes.reduce((sum, s) => sum + s.points, 0);

  const payouts: PayoutPreview[] = [];

  if (winningPot > 0) {
    for (const stake of winningStakes) {
      const share = stake.points / winningPot;
      const payout = Math.floor(stake.points + share * losingPot);
      payouts.push({
        viewer_id: stake.viewer_id,
        points_staked: stake.points,
        points_paid: payout,
      });
    }
  }

  return {
    prediction,
    payouts,
    totalWinningPot: winningPot,
    totalLosingPot: losingPot,
  };
}
