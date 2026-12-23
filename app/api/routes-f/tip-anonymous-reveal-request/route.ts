/**
 * Tip Anonymous Reveal Request — issue #2155
 *
 * POST  { creator_id, viewer_id } -> a creator asks an anonymous tipper to
 *       reveal their identity (e.g. to thank them personally). Creator-only.
 * GET   ?viewer_id=  -> a viewer's pending reveal requests. Viewer-only.
 * PATCH { request_id, viewer_id, approve } -> the viewer approves or denies
 *       a pending request addressed to them. Viewer-only.
 *
 * Scope: all files live inside app/api/routes-f/tip-anonymous-reveal-request/
 */
import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import {
  hasPendingRequest,
  createRequest,
  getRequest,
  listPendingForViewer,
  resolveRequest,
  _resetStore,
} from "./store";
import type { CreateRevealRequestBody, RespondRevealRequestBody } from "./types";

export { _resetStore };

function badRequest(msg: string) {
  return NextResponse.json({ error: msg }, { status: 400 });
}

export async function POST(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) {
    return session.response;
  }

  let body: CreateRevealRequestBody;
  try {
    body = await req.json();
  } catch {
    return badRequest("Invalid JSON body");
  }

  const { creator_id, viewer_id } = body;

  if (!creator_id || typeof creator_id !== "string") {
    return badRequest("creator_id is required");
  }
  if (!viewer_id || typeof viewer_id !== "string") {
    return badRequest("viewer_id is required");
  }

  if (session.userId !== creator_id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (hasPendingRequest(creator_id, viewer_id)) {
    return badRequest("A reveal request is already pending for this viewer");
  }

  const request = createRequest(creator_id, viewer_id);
  return NextResponse.json(request, { status: 201 });
}

export async function GET(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) {
    return session.response;
  }

  const viewer_id = new URL(req.url).searchParams.get("viewer_id");
  if (!viewer_id) {
    return badRequest("viewer_id is required");
  }

  if (session.userId !== viewer_id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({ viewer_id, requests: listPendingForViewer(viewer_id) });
}

export async function PATCH(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) {
    return session.response;
  }

  let body: RespondRevealRequestBody;
  try {
    body = await req.json();
  } catch {
    return badRequest("Invalid JSON body");
  }

  const { request_id, viewer_id, approve } = body;

  if (!request_id || typeof request_id !== "string") {
    return badRequest("request_id is required");
  }
  if (!viewer_id || typeof viewer_id !== "string") {
    return badRequest("viewer_id is required");
  }
  if (typeof approve !== "boolean") {
    return badRequest("approve must be a boolean");
  }

  if (session.userId !== viewer_id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const existing = getRequest(request_id);
  if (!existing || existing.viewer_id !== viewer_id) {
    return NextResponse.json({ error: "Reveal request not found" }, { status: 404 });
  }
  if (existing.status !== "pending") {
    return badRequest(`Reveal request has already been ${existing.status}`);
  }

  const resolved = resolveRequest(request_id, approve);
  return NextResponse.json(resolved, { status: 200 });
}
