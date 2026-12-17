export interface ResetLeaderboardRequest {
  communityId: string;
}

export interface ResetLeaderboardResponse {
  success: boolean;
  communityId: string;
  resetAt: string;
  message: string;
}

export interface ResetLeaderboardError {
  error: string;
}
