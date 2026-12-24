import type { LicenseRequest } from "./types";
import { licenseRequestStore, nextRequestId } from "./seedData";

export class DuplicatePendingRequestError extends Error {}
export class LicenseRequestNotFoundError extends Error {}

export function createRequest(
  clipId: string,
  requesterId: string,
  purpose: string,
  now: string = new Date().toISOString()
): LicenseRequest {
  const alreadyPending = Array.from(licenseRequestStore.values()).some(
    r => r.clip_id === clipId && r.requester_id === requesterId && r.status === "pending"
  );
  if (alreadyPending) {
    throw new DuplicatePendingRequestError(
      `requester '${requesterId}' already has a pending license request for clip '${clipId}'`
    );
  }

  const request: LicenseRequest = {
    request_id: nextRequestId(),
    clip_id: clipId,
    requester_id: requesterId,
    purpose,
    status: "pending",
    created_at: now,
  };
  licenseRequestStore.set(request.request_id, request);
  return request;
}

export function getRequest(requestId: string): LicenseRequest {
  const request = licenseRequestStore.get(requestId);
  if (!request) {
    throw new LicenseRequestNotFoundError(`license request '${requestId}' not found`);
  }
  return request;
}
