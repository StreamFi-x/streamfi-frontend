/**
 * Tip Anonymous Toggle — issue #2154
 *
 * GET  ?viewer_id=&creator_id=  -> current anonymous-tipping preference
 * POST { viewer_id, creator_id, anonymous } -> sets whether this viewer's
 *      tips to this creator are attributed to "Anonymous" in public views.
 *      Viewer-scoped: only the viewer themselves can read or change it.
 *
 * Scope: all files live inside app/api/routes-f/tip-anonymous-toggle/
 */
import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { getPreference, setPreference, _resetStore } from "./store";
import type { SetAnonymousRequest } from "./types";

export { _resetStore };

function badRequest(msg: string) {
  return NextResponse.json({ error: msg }, { status: 400 });
}

export async function GET(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) {
    return session.response;
  }

  const { searchParams } = new URL(req.url);
  const viewer_id = searchParams.get("viewer_id");
  const creator_id = searchParams.get("creator_id");

  if (!viewer_id) {return badRequest("viewer_id is required");}
  if (!creator_id) {return badRequest("creator_id is required");}

  if (session.userId !== viewer_id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json(getPreference(viewer_id, creator_id));
}

export async function POST(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) {
    return session.response;
  }

  let body: SetAnonymousRequest;
  try {
    body = await req.json();
  } catch {
    return badRequest("Invalid JSON body");
  }

  const { viewer_id, creator_id, anonymous } = body;

  if (!viewer_id || typeof viewer_id !== "string") {
    return badRequest("viewer_id is required");
  }
  if (!creator_id || typeof creator_id !== "string") {
    return badRequest("creator_id is required");
  }
  if (typeof anonymous !== "boolean") {
    return badRequest("anonymous must be a boolean");
  }

  if (session.userId !== viewer_id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const updated = {
    viewer_id,
    creator_id,
    anonymous,
    updated_at: new Date().toISOString(),
  };
  setPreference(updated);

  return NextResponse.json(updated, { status: 200 });
}
