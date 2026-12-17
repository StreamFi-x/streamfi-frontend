import type { ViewerReport } from "./types";

/**
 * Seed viewer report history for the StreamFi platform.
 *
 * viewer_001  — 5 reports (2 pending, 2 reviewed, 1 resolved)
 * viewer_002  — 3 reports (1 pending, 1 reviewed, 1 resolved)
 * viewer_003  — 2 reports (all pending)
 */
export const SEED_REPORTS: ViewerReport[] = [
  // ── viewer_001 ────────────────────────────────────────────────────────────
  {
    id: "vr_001",
    viewer_id: "viewer_001",
    target_id: "user_bad_001",
    target_type: "user",
    report_type: "harassment",
    description: "User sent harassing messages in chat during stream",
    status: "pending",
    created_at: "2026-06-25T14:00:00Z",
  },
  {
    id: "vr_002",
    viewer_id: "viewer_001",
    target_id: "stream_xyz",
    target_type: "stream",
    report_type: "content",
    description: "Stream title was misleading about content",
    status: "pending",
    created_at: "2026-06-25T15:30:00Z",
  },
  {
    id: "vr_003",
    viewer_id: "viewer_001",
    target_id: "msg_12345",
    target_type: "chat_message",
    report_type: "other",
    description: "Spam message with suspicious links",
    status: "reviewed",
    created_at: "2026-06-24T10:00:00Z",
  },
  {
    id: "vr_004",
    viewer_id: "viewer_001",
    target_id: "user_bad_002",
    target_type: "user",
    report_type: "user",
    description: "Account appears to be impersonating a streamer",
    status: "reviewed",
    created_at: "2026-06-23T08:30:00Z",
  },
  {
    id: "vr_005",
    viewer_id: "viewer_001",
    target_id: "stream_abc",
    target_type: "stream",
    report_type: "content",
    description: "Streamer broadcasting copyrighted content without permission",
    status: "resolved",
    created_at: "2026-06-20T12:00:00Z",
    resolved_at: "2026-06-22T16:45:00Z",
    resolution_notes: "Stream suspended for 7 days per DMCA violation",
  },

  // ── viewer_002 ────────────────────────────────────────────────────────────
  {
    id: "vr_006",
    viewer_id: "viewer_002",
    target_id: "msg_54321",
    target_type: "chat_message",
    report_type: "harassment",
    description: "Chat message contains hateful slurs",
    status: "pending",
    created_at: "2026-06-26T09:15:00Z",
  },
  {
    id: "vr_007",
    viewer_id: "viewer_002",
    target_id: "user_bad_003",
    target_type: "user",
    report_type: "other",
    description: "User selling unauthorized merchandise in DMs",
    status: "reviewed",
    created_at: "2026-06-25T11:00:00Z",
  },
  {
    id: "vr_008",
    viewer_id: "viewer_002",
    target_id: "stream_def",
    target_type: "stream",
    report_type: "content",
    description: "Stream marked age-restricted but no verification shown",
    status: "resolved",
    created_at: "2026-06-19T14:20:00Z",
    resolved_at: "2026-06-21T10:30:00Z",
    resolution_notes: "Viewer notified that stream complies with platform policy",
  },

  // ── viewer_003 ────────────────────────────────────────────────────────────
  {
    id: "vr_009",
    viewer_id: "viewer_003",
    target_id: "user_bad_004",
    target_type: "user",
    report_type: "user",
    description: "Bot account spamming duplicate messages",
    status: "pending",
    created_at: "2026-06-26T13:45:00Z",
  },
  {
    id: "vr_010",
    viewer_id: "viewer_003",
    target_id: "msg_99999",
    target_type: "chat_message",
    report_type: "other",
    description: "Message contains phishing link to fake wallet site",
    status: "pending",
    created_at: "2026-06-26T14:00:00Z",
  },
];
