export interface FanArtSubmission {
  id: string;
  stream_id: string;
  submitter_id: string;
  image_url: string;
  caption: string | null;
  submitted_at: string;
}

export interface PostSubmissionBody {
  stream_id: string;
  image_url: string;
  caption?: string;
}

export interface GetSubmissionsResponse {
  stream_id: string;
  submissions: FanArtSubmission[];
}
