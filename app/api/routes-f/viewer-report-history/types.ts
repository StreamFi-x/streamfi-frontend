/**
 * Types for GET /api/routes-f/viewer-report-history
 */

export type ReportType = "content" | "user" | "harassment" | "other";

export type ReportStatus = "pending" | "reviewed" | "resolved";

export interface ViewerReport {
  id: string;
  viewer_id: string;
  target_id: string;
  target_type: "stream" | "user" | "chat_message";
  report_type: ReportType;
  description: string;
  status: ReportStatus;
  created_at: string;
  resolved_at?: string;
  resolution_notes?: string;
}

export interface ViewerReportHistoryResponse {
  reports: ViewerReport[];
  total: number;
}
