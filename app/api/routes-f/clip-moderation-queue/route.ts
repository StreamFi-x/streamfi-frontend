/**
 * GET /api/routes-f/clip-moderation-queue?limit=<1..100, default 20>
 *
 * Moderator-only. Returns pending clip reports, oldest first.
 * 400 invalid limit, 401/403 from the admin check, 403 for admins without moderation access.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAdmin, roleCanAccess } from "@/lib/admin-auth";
import { validateQuery } from "@/app/api/routes-f/_lib/validate";
import { listPendingReports } from "./store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({
  limit: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? 20 : Number(v)))
    .pipe(
      z
        .number()
        .int("limit must be an integer")
        .min(1, "limit must be at least 1")
        .max(100, "limit must be at most 100")
    ),
});

export async function GET(req: NextRequest) {
  const auth = await authorizeAdmin(req, "clip-moderation-queue");
  if (!auth.ok) return auth.response;
  if (!roleCanAccess(auth.admin.role, "moderation")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = validateQuery(req, querySchema);
  if (parsed instanceof NextResponse) return parsed;

  const reports = listPendingReports(parsed.data.limit);
  return NextResponse.json({
    count: reports.length,
    reports: reports.map((r) => ({
      report_id: r.reportId,
      clip_id: r.clipId,
      reason: r.reason,
      created_at: new Date(r.createdAt).toISOString(),
    })),
  });
}
