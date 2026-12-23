export type LicenseDecision = "granted" | "denied";

export interface LicenseGrant {
  request_id: string;
  clip_id: string;
  decision: LicenseDecision;
  granted_by: string;
  decided_at: string;
}

export interface DecideLicenseBody {
  request_id: string;
  clip_id: string;
  decision: LicenseDecision;
  granted_by: string;
}

export interface LicenseGrantResponse {
  request_id: string;
  clip_id: string;
  decision: LicenseDecision;
  granted_by: string;
  decided_at: string;
}
