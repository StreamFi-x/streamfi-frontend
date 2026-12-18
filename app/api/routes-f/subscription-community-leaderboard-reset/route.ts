/**
 * POST /api/routes-f/subscription-community-leaderboard-reset
 * Body: { communityId: string }
 * Resets the leaderboard for a subscription-based community.
 * Only the community owner/creator can reset the leaderboard.
 * Returns success with the reset timestamp.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifySession } from "@/lib/auth/verify-session";
import { validateBody } from "@/app/api/routes-f/_lib/validate";
import { sql } from "@vercel/postgres";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const resetSchema = z.object({
  communityId: z.string().uuid("communityId must be a valid UUID"),
});

export async function POST(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  const bodyResult = await validateBody(req, resetSchema);
  if (bodyResult instanceof NextResponse) {
    return bodyResult;
  }
  const { communityId } = bodyResult.data;

  // Fetch the community to verify ownership and existence
  const { rows: communities } = await sql`
    SELECT id, creator_id, name
    FROM communities
    WHERE id = ${communityId}
    LIMIT 1
  `;
  const community = communities[0];

  if (!community) {
    return NextResponse.json(
      { error: "Community not found" },
      { status: 404 }
    );
  }

  // Authorization: only creator can reset the leaderboard
  if (community.creator_id !== session.userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    // Reset the leaderboard by clearing points/rankings for this community
    // Update the leaderboard table to reset scores
    const resetTimestamp = new Date().toISOString();
    
    await sql`
      UPDATE community_leaderboard
      SET points = 0,
          rank = NULL,
          updated_at = CURRENT_TIMESTAMP
      WHERE community_id = ${communityId}
    `;

    // Record the reset event for audit trail
    await sql`
      INSERT INTO community_leaderboard_history (community_id, action, performed_by, performed_at)
      VALUES (${communityId}, 'reset', ${session.userId}, CURRENT_TIMESTAMP)
    `;

    return NextResponse.json(
      {
        success: true,
        communityId,
        resetAt: resetTimestamp,
        message: "Leaderboard has been reset successfully",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error resetting community leaderboard:", error);
    return NextResponse.json(
      { error: "Failed to reset leaderboard" },
      { status: 500 }
    );
  }
}
