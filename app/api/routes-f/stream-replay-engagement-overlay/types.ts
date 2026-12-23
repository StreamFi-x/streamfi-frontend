export interface EngagementEvent {
  stream_id: string;
  offset_seconds: number;
  type: "chat_message" | "reaction" | "tip";
}

export interface EngagementBucket {
  bucket_start_seconds: number;
  chat_messages: number;
  reactions: number;
  tips: number;
  total: number;
}

export interface EngagementOverlayResponse {
  stream_id: string;
  bucket_size_seconds: number;
  buckets: EngagementBucket[];
  peak_bucket_start_seconds: number | null;
}
