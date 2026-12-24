/**
 * Process-local clip view log used for regional trending. Views are kept for the trailing window
 * only. Pruning happens on read so the log cannot grow without bound between requests.
 */
export const TRENDING_WINDOW_MS = 24 * 60 * 60 * 1000;

interface ViewEvent {
  clipId: string;
  region: string;
  at: number;
}

let events: ViewEvent[] = [];

export function recordClipView(clipId: string, region: string, at: number = Date.now()): void {
  events.push({ clipId, region, at });
}

export function trendingClipsByRegion(
  region: string,
  limit: number,
  now: number = Date.now()
): Array<{ clip_id: string; views: number }> {
  const cutoff = now - TRENDING_WINDOW_MS;
  events = events.filter((e) => e.at >= cutoff);

  const counts = new Map<string, number>();
  for (const e of events) {
    if (e.region !== region) continue;
    counts.set(e.clipId, (counts.get(e.clipId) ?? 0) + 1);
  }

  return [...counts.entries()]
    .map(([clip_id, views]) => ({ clip_id, views }))
    .sort((a, b) => b.views - a.views || a.clip_id.localeCompare(b.clip_id))
    .slice(0, limit);
}

export function clearClipViews(): void {
  events = [];
}
