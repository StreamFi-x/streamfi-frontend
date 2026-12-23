/**
 * Viewer Streak Freeze — issue #2150
 *
 * GET  ?viewer_id=&creator_id=  -> current freeze balance for the pair
 * POST { viewer_id, creator_id, amount? } -> grants `amount` (default 1)
 *      freezes, capped at MAX_FREEZES. Viewer-scoped: only the viewer
 *      themselves can read or grant their own balance.
 *
 * Scope: all files live inside app/api/routes-f/viewer-streak-freeze/
 */
import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { getBalance, setBalance, MAX_FREEZES, _resetStore } from "./store";
import type { GrantFreezeRequest } from "./types";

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

  return NextResponse.json(getBalance(viewer_id, creator_id));
}

export async function POST(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) {
    return session.response;
  }

  let body: GrantFreezeRequest;
  try {
    body = await req.json();
  } catch {
    return badRequest("Invalid JSON body");
  }

  const { viewer_id, creator_id, amount } = body;

  if (!viewer_id || typeof viewer_id !== "string") {
    return badRequest("viewer_id is required");
  }
  if (!creator_id || typeof creator_id !== "string") {
    return badRequest("creator_id is required");
  }
  if (amount !== undefined && (typeof amount !== "number" || amount <= 0)) {
    return badRequest("amount must be a positive number");
  }

  if (session.userId !== viewer_id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const current = getBalance(viewer_id, creator_id);
  const updated = {
    viewer_id,
    creator_id,
    freezes_available: Math.min(MAX_FREEZES, current.freezes_available + (amount ?? 1)),
    updated_at: new Date().toISOString(),
  };
  setBalance(updated);

  return NextResponse.json(updated, { status: 200 });
}
