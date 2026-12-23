import type { OverlayResultResponse } from "./types";
import { overlayResultStore } from "./seedData";

export class OverlayResultNotFoundError extends Error {}

export function getOverlayResult(overlayId: string): OverlayResultResponse {
  const record = overlayResultStore.get(overlayId);
  if (!record) {
    throw new OverlayResultNotFoundError(`overlay '${overlayId}' not found`);
  }

  const totalVotes = record.choices.reduce((sum, choice) => sum + choice.votes, 0);

  return {
    overlay_id: record.overlay_id,
    stream_id: record.stream_id,
    prompt: record.prompt,
    is_closed: record.is_closed,
    total_votes: totalVotes,
    choices: record.choices.map(choice => ({
      label: choice.label,
      votes: choice.votes,
      percentage: totalVotes === 0 ? 0 : Math.round((choice.votes / totalVotes) * 1000) / 10,
    })),
  };
}
