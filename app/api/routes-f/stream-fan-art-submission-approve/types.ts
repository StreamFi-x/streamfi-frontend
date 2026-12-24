export type ApprovalStatus = "pending" | "approved" | "rejected";

export interface ApproveSubmissionBody {
  creator_id: string;
  stream_id: string;
  submission_id: string;
  status: "approved" | "rejected";
}

export interface SubmissionWithStatus {
  id: string;
  stream_id: string;
  submitter_id: string;
  image_url: string;
  caption: string | null;
  submitted_at: string;
  status: ApprovalStatus;
}

export interface GetSubmissionApprovalsResponse {
  stream_id: string;
  submissions: SubmissionWithStatus[];
}
