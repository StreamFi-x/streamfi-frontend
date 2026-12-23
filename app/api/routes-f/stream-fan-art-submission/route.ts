import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { addSubmission, isAtCapacity, listSubmissions, MAX_SUBMISSIONS_PER_STREAM } from "./store";
import type { GetSubmissionsResponse, PostSubmissionBody } from "./types";

const CAPTION_MAX_LENGTH = 280;

/**
 * POST /api/routes-f/stream-fan-art-submission
 * Submit a piece of fan art for a stream. Requires an authenticated viewer
 * (any logged-in user, not just the stream owner — fan art is submitted by
 * fans).
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) {
    return session.response;
  }

  let body: PostSubmissionBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { stream_id, image_url, caption } = body;

  if (!stream_id || typeof stream_id !== "string") {
    return NextResponse.json({ error: "stream_id is required" }, { status: 400 });
  }
  if (!image_url || typeof image_url !== "string") {
    return NextResponse.json({ error: "image_url is required" }, { status: 400 });
  }

  try {
    new URL(image_url);
  } catch {
    return NextResponse.json({ error: "image_url must be a valid URL" }, { status: 400 });
  }

  if (caption !== undefined) {
    if (typeof caption !== "string") {
      return NextResponse.json({ error: "caption must be a string" }, { status: 400 });
    }
    if (caption.length > CAPTION_MAX_LENGTH) {
      return NextResponse.json(
        { error: `caption must be at most ${CAPTION_MAX_LENGTH} characters` },
        { status: 400 }
      );
    }
  }

  if (isAtCapacity(stream_id)) {
    return NextResponse.json(
      { error: `This stream has reached the cap of ${MAX_SUBMISSIONS_PER_STREAM} fan art submissions` },
      { status: 400 }
    );
  }

  const submission = addSubmission({
    stream_id,
    submitter_id: session.userId,
    image_url,
    caption: caption ?? null,
  });

  return NextResponse.json(submission, { status: 201 });
}

/**
 * GET /api/routes-f/stream-fan-art-submission?stream_id=<id>
 * List fan art submissions for a stream. Public — anyone viewing the stream
 * page can see the fan art gallery.
 */
export async function GET(req: NextRequest): Promise<NextResponse> {
  const streamId = req.nextUrl.searchParams.get("stream_id");

  if (!streamId) {
    return NextResponse.json({ error: "stream_id is required" }, { status: 400 });
  }

  const submissions = listSubmissions(streamId);
  return NextResponse.json({ stream_id: streamId, submissions } satisfies GetSubmissionsResponse);
}
