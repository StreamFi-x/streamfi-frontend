import type { LicenseRequest } from "./types";

export const licenseRequestStore = new Map<string, LicenseRequest>([
  [
    "req_seeded_1",
    {
      request_id: "req_seeded_1",
      clip_id: "clip_1",
      requester_id: "requester_1",
      purpose: "Re-use in a highlight reel",
      status: "pending",
      created_at: "2026-01-01T00:00:00.000Z",
    },
  ],
]);

let nextRequestNumber = 1;

export function nextRequestId(): string {
  return `req_${nextRequestNumber++}`;
}
