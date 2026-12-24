import type { LicenseGrant, LicenseDecision } from "./types";
import { licenseGrantStore } from "./seedData";

export class AlreadyDecidedError extends Error {}

export function decideLicense(
  requestId: string,
  clipId: string,
  decision: LicenseDecision,
  grantedBy: string,
  now: string = new Date().toISOString()
): LicenseGrant {
  if (licenseGrantStore.has(requestId)) {
    throw new AlreadyDecidedError(
      `license request '${requestId}' has already been decided`
    );
  }

  const grant: LicenseGrant = {
    request_id: requestId,
    clip_id: clipId,
    decision,
    granted_by: grantedBy,
    decided_at: now,
  };
  licenseGrantStore.set(requestId, grant);
  return grant;
}

export function getDecision(requestId: string): LicenseGrant | null {
  return licenseGrantStore.get(requestId) ?? null;
}
