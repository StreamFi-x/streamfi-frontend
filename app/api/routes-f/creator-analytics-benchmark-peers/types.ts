export type BenchmarkMetric = "revenue" | "viewers" | "chat_engagement";

export interface PeerGroupStats {
  metric: BenchmarkMetric;
  peer_group: string;
  average: number;
  median: number;
  p75: number;
  p90: number;
  sample_size: number;
}

export interface BenchmarkPeersResponse {
  creator_id: string;
  metric: BenchmarkMetric;
  creator_value: number;
  peer_group: PeerGroupStats;
  percentile_rank: number;
}
