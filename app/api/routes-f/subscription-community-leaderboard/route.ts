/**
 * GET /api/routes-f/subscription-community-leaderboard?limit=<1..50, default 10>
 *   Public. Communities ranked by subscriber count, highest first; ties sort by name.
 *   400 for an invalid limit.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { validateQuery } from "@/app/api/routes-f/_lib/validate";
import { topCommunities } from "./store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({
  limit: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? 10 : Number(v)))
    .pipe(
      z
        .number()
        .int("limit must be an integer")
        .min(1, "limit must be at least 1")
        .max(50, "limit must be at most 50"),
    ),
});

export async function GET(req: NextRequest) {
  const parsed = validateQuery(req, querySchema);
  if (parsed instanceof NextResponse) return parsed;

  const rows = topCommunities(parsed.data.limit);
  return NextResponse.json({
    count: rows.length,
    leaderboard: rows.map((c, i) => ({
      rank: i + 1,
      community_id: c.communityId,
      name: c.name,
      subscriber_count: c.subscriberCount,
    })),
  });
}
