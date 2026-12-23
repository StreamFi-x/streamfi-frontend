export type LicenseRequestStatus = "pending" | "granted" | "denied";

export interface LicenseRequest {
  request_id: string;
  clip_id: string;
  requester_id: string;
  purpose: string;
  status: LicenseRequestStatus;
  created_at: string;
}

export interface CreateLicenseRequestBody {
  clip_id: string;
  requester_id: string;
  purpose: string;
}

export interface LicenseRequestResponse {
  request_id: string;
  clip_id: string;
  requester_id: string;
  purpose: string;
  status: LicenseRequestStatus;
  created_at: string;
}
