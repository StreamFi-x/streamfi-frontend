export type RevealRequestStatus = "pending" | "approved" | "denied";

export interface RevealRequest {
  request_id: string;
  creator_id: string;
  viewer_id: string;
  status: RevealRequestStatus;
  created_at: string;
  resolved_at: string | null;
}

export interface CreateRevealRequestBody {
  creator_id: string;
  viewer_id: string;
}

export interface RespondRevealRequestBody {
  request_id: string;
  viewer_id: string;
  approve: boolean;
}
