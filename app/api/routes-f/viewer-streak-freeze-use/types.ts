export interface FreezeUseRequest {
  viewer_id: string;
  creator_id: string;
  on_date?: string; // YYYY-MM-DD, defaults to today
}

export interface FreezeUseRecord {
  viewer_id: string;
  creator_id: string;
  used_on: string;
  used_at: string;
}
