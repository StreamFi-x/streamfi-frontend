import type { LicenseGrant } from "./types";

/** Keyed by request_id — at most one decision per license request. */
export const licenseGrantStore = new Map<string, LicenseGrant>([
  [
    "req_already_decided_1",
    {
      request_id: "req_already_decided_1",
      clip_id: "clip_1",
      decision: "granted",
      granted_by: "creator_1",
      decided_at: "2026-01-01T00:00:00.000Z",
    },
  ],
]);
