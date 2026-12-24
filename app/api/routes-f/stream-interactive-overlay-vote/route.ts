/**
 * POST /api/routes-f/stream-interactive-overlay-vote
 * A viewer casts a vote on an open interactive stream overlay. Votes are
 * rejected once the overlay has been closed.
 */
import { NextRequest, NextResponse } from "next/server";
import type { VoteOverlayBody, VoteOverlayResponse } from "./types";
import {
  castVote,
  AlreadyVotedError,
  InvalidChoiceIndexError,
  OverlayClosedError,
  OverlayNotFoundError,
} from "./store";

export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: VoteOverlayBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid JSON body" }, { status: 400 });
  }

  const { overlay_id, choice_index, viewer_id } = body;

  if (!overlay_id || typeof overlay_id !== "string") {
    return NextResponse.json({ error: "overlay_id is required" }, { status: 400 });
  }
  if (typeof choice_index !== "number" || !Number.isInteger(choice_index)) {
    return NextResponse.json(
      { error: "choice_index is required and must be an integer" },
      { status: 400 }
    );
  }
  if (!viewer_id || typeof viewer_id !== "string") {
    return NextResponse.json(
      { error: "viewer_id is required" },
      { status: 400 }
    );
  }

  try {
    const { votes } = castVote(overlay_id, choice_index, viewer_id);
    return NextResponse.json({
      overlay_id,
      choice_index,
      votes,
    } as VoteOverlayResponse);
  } catch (error) {
    if (error instanceof OverlayNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof OverlayClosedError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof InvalidChoiceIndexError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof AlreadyVotedError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    throw error;
  }
}
