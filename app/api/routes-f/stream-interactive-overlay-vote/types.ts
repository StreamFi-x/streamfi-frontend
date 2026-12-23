export interface OverlayChoice {
  label: string;
  votes: number;
}

export interface Overlay {
  overlay_id: string;
  stream_id: string;
  prompt: string;
  choices: OverlayChoice[];
  is_closed: boolean;
  voters: Set<string>;
}

export interface VoteOverlayBody {
  overlay_id: string;
  choice_index: number;
  viewer_id: string;
}

export interface VoteOverlayResponse {
  overlay_id: string;
  choice_index: number;
  votes: number;
}
