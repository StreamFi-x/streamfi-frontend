export interface FreezeBalance {
  viewer_id: string;
  creator_id: string;
  freezes_available: number;
  updated_at: string;
}

export interface GrantFreezeRequest {
  viewer_id: string;
  creator_id: string;
  amount?: number;
}
