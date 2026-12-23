/**
 * POST /api/routes-f/stream-lowlight-reel-remove
 * Body: { creator_id, start_seconds }
 *
 * Dismisses one timestamp from a creator's lowlight reel (see
 * ../stream-lowlight-reel) so an editor's "not worth trimming" call sticks
 * across future fetches of the same reel. Creator-only.
 *
 * GET /api/routes-f/stream-lowlight-reel-remove?creator_id=<id>
 *
 * Returns the reel with previously-removed entries filtered out.
 */
import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { getLastSessionForCreator } from "../stream-lowlight-reel/seed";
import { detectLowlights } from "../stream-lowlight-reel/lowlights";
import { removeLowlight, isRemoved } from "./store";
import type { RemoveLowlightBody, RemoveLowlightResponse } from "./types";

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

  const lowlights = detectLowlights(session).filter(
    (lowlight) => !isRemoved(creator_id, lowlight.start_seconds)
  );

  return NextResponse.json({
    creator_id: session.creator_id,
    stream_id: session.stream_id,
    ended_at: session.ended_at,
    lowlights,
  });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) {return session.response;}

  let body: RemoveLowlightBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid JSON body" }, { status: 400 });
  }

  const { creator_id, start_seconds } = body;

  if (!creator_id || typeof creator_id !== "string") {
    return NextResponse.json({ error: "creator_id is required" }, { status: 400 });
  }
  if (typeof start_seconds !== "number" || !Number.isFinite(start_seconds)) {
    return NextResponse.json({ error: "start_seconds must be a number" }, { status: 400 });
  }

  if (session.userId !== creator_id) {
    return NextResponse.json(
      { error: "only the creator can remove entries from their own lowlight reel" },
      { status: 403 }
    );
  }

  const lastSession = getLastSessionForCreator(creator_id);
  if (!lastSession) {
    return NextResponse.json(
      { error: `no session found for creator_id: ${creator_id}` },
      { status: 404 }
    );
  }

  const currentLowlights = detectLowlights(lastSession);
  const target = currentLowlights.find((l) => l.start_seconds === start_seconds);
  if (!target) {
    return NextResponse.json(
      { error: `no lowlight entry found at start_seconds: ${start_seconds}` },
      { status: 404 }
    );
  }

  removeLowlight(creator_id, start_seconds);

  const lowlights = currentLowlights.filter(
    (lowlight) => !isRemoved(creator_id, lowlight.start_seconds)
  );

  return NextResponse.json({
    creator_id: lastSession.creator_id,
    stream_id: lastSession.stream_id,
    removed: { start_seconds },
    lowlights,
  } satisfies RemoveLowlightResponse);
}
