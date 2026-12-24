import type { BenchmarkMetric, PeerGroupStats } from "./types";

interface CreatorRecord {
  creator_id: string;
  peer_group: string;
  values: Partial<Record<BenchmarkMetric, number>>;
}

/** In-memory store of creator metric values, grouped by peer_group. */
export const creatorRecords = new Map<string, CreatorRecord>();

const SEED: CreatorRecord[] = [
  { creator_id: "creator_001", peer_group: "gaming_mid_tier", values: { revenue: 420, viewers: 180, chat_engagement: 0.32 } },
  { creator_id: "creator_002", peer_group: "gaming_mid_tier", values: { revenue: 610, viewers: 240, chat_engagement: 0.41 } },
  { creator_id: "creator_003", peer_group: "gaming_mid_tier", values: { revenue: 300, viewers: 150, chat_engagement: 0.28 } },
  { creator_id: "creator_004", peer_group: "gaming_mid_tier", values: { revenue: 890, viewers: 310, chat_engagement: 0.52 } },
  { creator_id: "creator_005", peer_group: "music_small", values: { revenue: 120, viewers: 60, chat_engagement: 0.15 } },
  { creator_id: "creator_006", peer_group: "music_small", values: { revenue: 150, viewers: 70, chat_engagement: 0.2 } },
];

function seedStore(): void {
  creatorRecords.clear();
  for (const entry of SEED) {
    creatorRecords.set(entry.creator_id, { ...entry, values: { ...entry.values } });
  }
}

seedStore();

export function resetStore(): void {
  seedStore();
}

export function getCreator(creatorId: string): CreatorRecord | undefined {
  return creatorRecords.get(creatorId);
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

/**
 * Computes aggregate stats for every creator in `peerGroup` that has a value
 * for `metric`, excluding `creatorId` itself from the peer set (a creator is
 * benchmarked against peers, not against their own value).
 */
export function getPeerGroupStats(
  peerGroup: string,
  metric: BenchmarkMetric,
  excludeCreatorId: string
): PeerGroupStats | undefined {
  const values: number[] = [];
  for (const record of creatorRecords.values()) {
    if (record.creator_id === excludeCreatorId) continue;
    if (record.peer_group !== peerGroup) continue;
    const value = record.values[metric];
    if (value !== undefined) values.push(value);
  }

  if (values.length === 0) return undefined;

  const sorted = [...values].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);

  return {
    metric,
    peer_group: peerGroup,
    average: sum / sorted.length,
    median: percentile(sorted, 50),
    p75: percentile(sorted, 75),
    p90: percentile(sorted, 90),
    sample_size: sorted.length,
  };
}

/** Fraction (0-100) of peer values at or below `value`. */
export function percentileRank(peerGroup: string, metric: BenchmarkMetric, excludeCreatorId: string, value: number): number {
  const values: number[] = [];
  for (const record of creatorRecords.values()) {
    if (record.creator_id === excludeCreatorId) continue;
    if (record.peer_group !== peerGroup) continue;
    const v = record.values[metric];
    if (v !== undefined) values.push(v);
  }
  if (values.length === 0) return 0;
  const atOrBelow = values.filter(v => v <= value).length;
  return Math.round((atOrBelow / values.length) * 100);
}
