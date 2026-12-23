/**
 * GET /api/routes-f/stream-replay-chapter-markers?stream_id=XXX
 *   Returns a replay's chapter markers, ordered by offset_seconds ascending.
 *   Public read (markers are part of the viewer-facing replay UI).
 *
 *   Response 200: { stream_id, markers: ChapterMarker[] }
 *
 * POST /api/routes-f/stream-replay-chapter-markers
 *   Adds a chapter marker to a replay. The first caller to add a marker
 *   for a given stream_id becomes its owner; only that owner may add
 *   further markers for it.
 *
 *   Body: { stream_id, label, offset_seconds }
 *
 *   Response 201: ChapterMarker
 *
 *   Error responses:
 *     400 — missing/invalid stream_id, label, or offset_seconds
 *     401 — unauthenticated
 *     403 — caller is not the stream's marker owner
 */
import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import type { CreateChapterMarkerBody } from "./types";
import { createMarker, getStreamOwner, listMarkers } from "./store";

const MAX_LABEL_LENGTH = 100;

export async function GET(req: NextRequest): Promise<NextResponse> {
  const streamId = req.nextUrl.searchParams.get("stream_id");
  if (!streamId) {
    return NextResponse.json({ error: "stream_id is required" }, { status: 400 });
  }

  return NextResponse.json({ stream_id: streamId, markers: listMarkers(streamId) });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) {
    return session.response;
  }

  let body: CreateChapterMarkerBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { stream_id, label, offset_seconds } = body;

  if (!stream_id || typeof stream_id !== "string") {
    return NextResponse.json({ error: "stream_id is required" }, { status: 400 });
  }

  if (!label || typeof label !== "string" || label.trim().length === 0) {
    return NextResponse.json({ error: "label is required" }, { status: 400 });
  }

  if (label.length > MAX_LABEL_LENGTH) {
    return NextResponse.json(
      { error: `label must be at most ${MAX_LABEL_LENGTH} characters` },
      { status: 400 }
    );
  }

  if (typeof offset_seconds !== "number" || !Number.isFinite(offset_seconds) || offset_seconds < 0) {
    return NextResponse.json(
      { error: "offset_seconds is required and must be a non-negative number" },
      { status: 400 }
    );
  }

  const owner = getStreamOwner(stream_id);
  if (owner && owner !== session.userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const marker = createMarker(session.userId, stream_id, label.trim(), offset_seconds);

  return NextResponse.json(marker, { status: 201 });
}
