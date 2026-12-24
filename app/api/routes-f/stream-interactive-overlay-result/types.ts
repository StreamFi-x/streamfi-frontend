export interface OverlayResultChoice {
  label: string;
  votes: number;
}

export interface OverlayResultRecord {
  overlay_id: string;
  stream_id: string;
  prompt: string;
  choices: OverlayResultChoice[];
  is_closed: boolean;
}

export interface OverlayResultChoiceView {
  label: string;
  votes: number;
  percentage: number;
}

export interface OverlayResultResponse {
  overlay_id: string;
  stream_id: string;
  prompt: string;
  is_closed: boolean;
  total_votes: number;
  choices: OverlayResultChoiceView[];
}
