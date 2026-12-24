/**
 * /api/routes-f/creator-live-shopping-session
 *
 * POST  — a creator starts a live shopping session for one of their streams.
 *         Rejects if that stream already has an active session.
 * GET   — fetch the active session for a stream (?stream_id=).
 * DELETE — the owning creator ends the active session for a stream.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { validateBody, validateQuery } from "@/app/api/routes-f/_lib/validate";
import {
  startSession,
  getActiveSession,
  endSession,
  SessionAlreadyActiveError,
  SessionNotFoundError,
  NotSessionOwnerError,
} from "./store";
import type { StartSessionResponse } from "./types";

const startBodySchema = z.object({
  creator_id: z.string().min(1, "creator_id is required"),
  stream_id: z.string().min(1, "stream_id is required"),
  title: z.string().min(1, "title is required"),
});

const streamQuerySchema = z.object({
  stream_id: z.string().min(1, "stream_id is required"),
});

const endBodySchema = z.object({
  creator_id: z.string().min(1, "creator_id is required"),
  stream_id: z.string().min(1, "stream_id is required"),
});

export async function POST(req: NextRequest): Promise<NextResponse> {
  const bodyResult = await validateBody(req, startBodySchema);
  if (bodyResult instanceof NextResponse) {
    return bodyResult;
  }
  const { creator_id, stream_id, title } = bodyResult.data;

  try {
    const session = startSession(creator_id, stream_id, title);
    return NextResponse.json({
      session_id: session.session_id,
      creator_id: session.creator_id,
      stream_id: session.stream_id,
      title: session.title,
      status: session.status,
      created_at: session.created_at,
    } as StartSessionResponse);
  } catch (error) {
    if (error instanceof SessionAlreadyActiveError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    throw error;
  }
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const queryResult = validateQuery(req, streamQuerySchema);
  if (queryResult instanceof NextResponse) {
    return queryResult;
  }
  const { stream_id } = queryResult.data;

  const session = getActiveSession(stream_id);
  if (!session) {
    return NextResponse.json(
      { error: `no active live shopping session for stream '${stream_id}'` },
      { status: 404 }
    );
  }
  return NextResponse.json(session);
}

export async function DELETE(req: NextRequest): Promise<NextResponse> {
  const bodyResult = await validateBody(req, endBodySchema);
  if (bodyResult instanceof NextResponse) {
    return bodyResult;
  }
  const { creator_id, stream_id } = bodyResult.data;

  try {
    const session = endSession(stream_id, creator_id);
    return NextResponse.json(session);
  } catch (error) {
    if (error instanceof SessionNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof NotSessionOwnerError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    throw error;
  }
}
