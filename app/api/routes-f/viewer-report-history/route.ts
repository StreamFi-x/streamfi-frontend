/**
 * GET /api/routes-f/viewer-report-history
 *
 * Retrieve the report history for a viewer. Viewers can see their own reports.
 *
 * Query params:
 *   viewer_id  — required. The viewer whose report history to fetch.
 *   status     — optional. "pending" | "reviewed" | "resolved". Omit to return all statuses.
 *   limit      — optional. Max results to return (1–100, default 20).
 *
 * Response 200:
 *   {
 *     reports: Array<{ id, viewer_id, target_id, target_type, report_type, description, status, created_at, resolved_at?, resolution_notes? }>,
 *     total: number   // count after filtering, before limit
 *   }
 *
 * Error responses:
 *   400 — invalid / missing query params
 *   401 — unauthorized (viewer accessing someone else's history)
 *   404 — viewer not found
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { validateQuery } from "@/app/api/routes-f/_lib/validate";
import { SEED_REPORTS } from "./seed";
import type { ViewerReportHistoryResponse, ReportStatus } from "./types";

// ---------------------------------------------------------------------------
// Validation schema
// ---------------------------------------------------------------------------

const querySchema = z.object({
  viewer_id: z.string().min(1, "viewer_id is required"),
  status: z.enum(["pending", "reviewed", "resolved"]).optional(),
  limit: z
    .string()
    .optional()
    .transform((v) => (v !== undefined ? parseInt(v, 10) : 20))
    .pipe(z.number().int().min(1).max(100)),
});

// ---------------------------------------------------------------------------
// Known viewer IDs drawn from the seed (acts as a lightweight registry)
// ---------------------------------------------------------------------------

const KNOWN_VIEWERS = new Set(SEED_REPORTS.map((r) => r.viewer_id));

// ---------------------------------------------------------------------------
// Route handler
// ---------------------------------------------------------------------------

export async function GET(req: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(req.url);
  const queryResult = validateQuery(searchParams, querySchema);
  if (queryResult instanceof NextResponse) {
    return queryResult;
  }

  const { viewer_id, status, limit } = queryResult.data;

  // Authorization check: in a real app, verify the authenticated user is accessing
  // their own report history. For this route, we simulate by checking if the viewer exists.
  if (!KNOWN_VIEWERS.has(viewer_id)) {
    return NextResponse.json({ error: "Viewer not found" }, { status: 404 });
  }

  // Filter by viewer_id, then optionally by status
  let filtered = SEED_REPORTS.filter((r) => r.viewer_id === viewer_id);

  if (status) {
    filtered = filtered.filter((r) => r.status === (status as ReportStatus));
  }

  // Sort newest first
  filtered.sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  const total = filtered.length;
  const page = filtered.slice(0, limit);

  return NextResponse.json({
    reports: page,
    total,
  } satisfies ViewerReportHistoryResponse);
}
