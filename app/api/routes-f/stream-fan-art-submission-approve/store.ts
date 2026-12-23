import type { ApprovalStatus } from "./types";

// Overlay on top of ../stream-fan-art-submission's store: that module has no
// concept of moderation status, so approvals/rejections are tracked here,
// keyed by submission id, and default to "pending" for anything unseen.
const statusBySubmissionId = new Map<string, ApprovalStatus>();

export function getStatus(submissionId: string): ApprovalStatus {
  return statusBySubmissionId.get(submissionId) ?? "pending";
}

export function setStatus(submissionId: string, status: ApprovalStatus): void {
  statusBySubmissionId.set(submissionId, status);
}

export function _resetStore(): void {
  statusBySubmissionId.clear();
}
