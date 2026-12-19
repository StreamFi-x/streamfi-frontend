/**
 * GET /api/routes-f/subscription-community-leaderboard?community_id=<uuid>&limit=<1..50, default 10>
 *   Public. Members of one subscription community ranked by points, highest first;
 *   equal points sort by username. This is the leaderboard that
 *   subscription-community-leaderboard-reset clears.
 *   400 for a missing or invalid community_id or limit. 404 for an unknown community.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { validateQuery } from "@/app/api/routes-f/_lib/validate";
import { getCommunity, topMembers } from "./store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({
  community_id: z
    .string({ message: "community_id is required" })
    .uuid("community_id must be a valid UUID"),
  limit: z
    .string()
    .optional()
    .transform(v => (v === undefined ? 10 : Number(v)))
    .pipe(
      z
        .number()
        .int("limit must be an integer")
        .min(1, "limit must be at least 1")
        .max(50, "limit must be at most 50")
    ),
});

export async function GET(req: NextRequest) {
  const parsed = validateQuery(req, querySchema);
  if (parsed instanceof NextResponse) return parsed;

  const community = getCommunity(parsed.data.community_id);
  if (!community) {
    return NextResponse.json({ error: "Community not found" }, { status: 404 });
  }

  const rows = topMembers(community, parsed.data.limit);
  return NextResponse.json({
    community_id: community.communityId,
    community_name: community.name,
    count: rows.length,
    leaderboard: rows.map((m, i) => ({
      rank: i + 1,
      user_id: m.userId,
      username: m.username,
      points: m.points,
    })),
  });
}
