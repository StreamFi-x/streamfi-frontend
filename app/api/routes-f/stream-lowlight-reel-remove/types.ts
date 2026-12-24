export interface RemoveLowlightBody {
  creator_id: string;
  start_seconds: number;
}

export interface RemoveLowlightResponse {
  creator_id: string;
  stream_id: string;
  removed: { start_seconds: number };
  lowlights: import("../stream-lowlight-reel/types").LowlightTimestamp[];
}
