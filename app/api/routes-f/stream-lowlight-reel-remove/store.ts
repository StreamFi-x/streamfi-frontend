// Tracks lowlight timestamps a creator has dismissed from their reel, keyed
// by creator_id so removals persist across repeated GETs of the same reel.
const removedByCreator = new Map<string, Set<number>>();

export function removeLowlight(creatorId: string, startSeconds: number): void {
  const existing = removedByCreator.get(creatorId) ?? new Set<number>();
  existing.add(startSeconds);
  removedByCreator.set(creatorId, existing);
}

export function isRemoved(creatorId: string, startSeconds: number): boolean {
  return removedByCreator.get(creatorId)?.has(startSeconds) ?? false;
}

export function _resetStore(): void {
  removedByCreator.clear();
}
