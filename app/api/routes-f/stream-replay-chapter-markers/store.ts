import type { ChapterMarker } from "./types";

/** In-memory store, keyed by marker id. Exported so tests can reset between runs. */
export const markers = new Map<string, ChapterMarker>();

/**
 * Tracks which creator owns each stream_id, established by whoever creates
 * the first marker for it. Self-contained (no dependency on another
 * routes-f route's store), matching the issue's "self-contained" scope.
 */
export const streamOwners = new Map<string, string>();

let seq = 0;

function seedStore(): void {
  markers.clear();
  streamOwners.clear();
  seq = 0;
}

seedStore();

export function resetStore(): void {
  seedStore();
}

export function listMarkers(streamId: string): ChapterMarker[] {
  return [...markers.values()]
    .filter(m => m.stream_id === streamId)
    .sort((a, b) => a.offset_seconds - b.offset_seconds);
}

export function getStreamOwner(streamId: string): string | undefined {
  return streamOwners.get(streamId);
}

export function createMarker(
  creatorId: string,
  streamId: string,
  label: string,
  offsetSeconds: number,
  now: number = Date.now()
): ChapterMarker {
  if (!streamOwners.has(streamId)) {
    streamOwners.set(streamId, creatorId);
  }

  seq += 1;
  const marker: ChapterMarker = {
    id: `marker_${seq}`,
    stream_id: streamId,
    creator_id: creatorId,
    label,
    offset_seconds: offsetSeconds,
    created_at: new Date(now).toISOString(),
  };
  markers.set(marker.id, marker);
  return marker;
}
