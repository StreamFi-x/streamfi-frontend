export interface Clip {
  clip_id: string;
  category: string;
  created_at: string;
  view_count: number;
}

export interface TrendingClip {
  clip_id: string;
  category: string;
  view_count: number;
  created_at: string;
}

export interface TrendingByCategoryResponse {
  category: string;
  window_hours: number;
  clips: TrendingClip[];
}
