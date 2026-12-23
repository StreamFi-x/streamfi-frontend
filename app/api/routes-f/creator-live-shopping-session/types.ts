export interface LiveShoppingSession {
  session_id: string;
  creator_id: string;
  stream_id: string;
  title: string;
  status: "active" | "ended";
  created_at: string;
  ended_at: string | null;
}

export interface StartSessionBody {
  creator_id: string;
  stream_id: string;
  title: string;
}

export interface StartSessionResponse {
  session_id: string;
  creator_id: string;
  stream_id: string;
  title: string;
  status: "active";
  created_at: string;
}
