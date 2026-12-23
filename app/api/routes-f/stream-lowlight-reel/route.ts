/**
 * GET /api/routes-f/stream-lowlight-reel?creator_id=<id>
 *
 * Returns the longest stretches of dead air (no chat or tips at all) from a
 * creator's last live session, so editors know which spans are safe to trim
 * from a VOD without cutting anything viewers engaged with.
 */
import { NextRequest, NextResponse } from "next/server";
import { getLastSessionForCreator } from "./seed";
import { detectLowlights } from "./lowlights";
import type { StreamLowlightReelResponse } from "./types";

export async function GET(req: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(req.url);
  const creator_id = searchParams.get("creator_id");

  if (!creator_id) {
    return NextResponse.json({ error: "creator_id is required" }, { status: 400 });
  }

  const session = getLastSessionForCreator(creator_id);
  if (!session) {
    return NextResponse.json(
      { error: `no session found for creator_id: ${creator_id}` },
      { status: 404 }
    );
  }

  const lowlights = detectLowlights(session);
  return NextResponse.json({
    creator_id: session.creator_id,
    stream_id: session.stream_id,
    ended_at: session.ended_at,
    lowlights,
  } satisfies StreamLowlightReelResponse);
}
