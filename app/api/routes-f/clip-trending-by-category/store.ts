import type { Clip } from "./types";

/** In-memory clip store. Exported so tests can reset between runs. */
export const clips = new Map<string, Clip>();

function seedStore(): void {
  clips.clear();
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 60 * 60 * 1000).toISOString();

  const seed: Clip[] = [
    { clip_id: "clip_1", category: "gaming", created_at: hoursAgo(2), view_count: 1200 },
    { clip_id: "clip_2", category: "gaming", created_at: hoursAgo(1), view_count: 50 },
    { clip_id: "clip_3", category: "gaming", created_at: hoursAgo(100), view_count: 90000 },
    { clip_id: "clip_4", category: "music", created_at: hoursAgo(3), view_count: 300 },
  ];
  for (const clip of seed) {
    clips.set(clip.clip_id, { ...clip });
  }
}

seedStore();

export function resetStore(): void {
  seedStore();
}

/**
 * Returns clips in `category` created within the last `windowHours` of
 * `now`, sorted by view_count descending. A clip outside the window is
 * excluded regardless of how many views it has — "trending" means recent
 * and popular, not merely popular.
 */
export function getTrendingByCategory(
  category: string,
  windowHours: number,
  now: number = Date.now()
): Clip[] {
  const cutoff = now - windowHours * 60 * 60 * 1000;

  return [...clips.values()]
    .filter(c => c.category === category)
    .filter(c => new Date(c.created_at).getTime() >= cutoff)
    .sort((a, b) => b.view_count - a.view_count);
}
