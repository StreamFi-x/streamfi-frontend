import type { Overlay } from "./types";
import { overlayStore } from "./seedData";

export class OverlayNotFoundError extends Error {}
export class OverlayClosedError extends Error {}
export class InvalidChoiceIndexError extends Error {}
export class AlreadyVotedError extends Error {}

export function castVote(
  overlayId: string,
  choiceIndex: number,
  viewerId: string
): { overlay: Overlay; votes: number } {
  const overlay = overlayStore.get(overlayId);
  if (!overlay) {
    throw new OverlayNotFoundError(`overlay '${overlayId}' not found`);
  }

  if (overlay.is_closed) {
    throw new OverlayClosedError(`overlay '${overlayId}' is closed to new votes`);
  }

  if (choiceIndex < 0 || choiceIndex >= overlay.choices.length) {
    throw new InvalidChoiceIndexError(
      `choice_index must be between 0 and ${overlay.choices.length - 1}`
    );
  }

  if (overlay.voters.has(viewerId)) {
    throw new AlreadyVotedError(
      `viewer '${viewerId}' has already voted on overlay '${overlayId}'`
    );
  }

  overlay.choices[choiceIndex].votes += 1;
  overlay.voters.add(viewerId);

  return { overlay, votes: overlay.choices[choiceIndex].votes };
}
