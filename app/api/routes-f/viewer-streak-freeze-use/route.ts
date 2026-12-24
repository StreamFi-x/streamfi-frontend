/**
 * Viewer Streak Freeze Use — issue #2151
 *
 * GET  ?viewer_id=&creator_id=  -> freeze-use history for the pair
 * POST { viewer_id, creator_id, on_date? } -> spends one freeze from the
 *      viewer-streak-freeze balance to cover a missed day (defaults to
 *      today). Fails if no freeze is available, or if that day was already
 *      covered.
 *
 * Scope: all files live inside app/api/routes-f/viewer-streak-freeze-use/,
 * except for reading/writing the shared freeze balance managed by the
 * sibling viewer-streak-freeze route (issue #2150).
 */
import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { getBalance, setBalance } from "@/app/api/routes-f/viewer-streak-freeze/store";
import { listUsage, wasUsedOn, recordUsage, _resetStore } from "./store";
import type { FreezeUseRequest } from "./types";

export { _resetStore };

function badRequest(msg: string) {
  return NextResponse.json({ error: msg }, { status: 400 });
}

function todayISO(): string {
  return new Date().toISOString().split("T")[0];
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

  return NextResponse.json({ viewer_id, creator_id, history: listUsage(viewer_id, creator_id) });
}

export async function POST(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) {
    return session.response;
  }

  let body: FreezeUseRequest;
  try {
    body = await req.json();
  } catch {
    return badRequest("Invalid JSON body");
  }

  const { viewer_id, creator_id, on_date } = body;

  if (!viewer_id || typeof viewer_id !== "string") {
    return badRequest("viewer_id is required");
  }
  if (!creator_id || typeof creator_id !== "string") {
    return badRequest("creator_id is required");
  }
  if (on_date !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(on_date)) {
    return badRequest("on_date must be in YYYY-MM-DD format");
  }

  if (session.userId !== viewer_id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const usedOn = on_date ?? todayISO();

  if (wasUsedOn(viewer_id, creator_id, usedOn)) {
    return badRequest(`A freeze was already used for ${usedOn}`);
  }

  const balance = getBalance(viewer_id, creator_id);
  if (balance.freezes_available <= 0) {
    return badRequest("No freezes available");
  }

  setBalance({
    ...balance,
    freezes_available: balance.freezes_available - 1,
    updated_at: new Date().toISOString(),
  });

  const usedAt = new Date().toISOString();
  recordUsage({ viewer_id, creator_id, used_on: usedOn, used_at: usedAt });

  return NextResponse.json(
    {
      viewer_id,
      creator_id,
      used_on: usedOn,
      freezes_available: balance.freezes_available - 1,
      message: `Freeze used to protect your streak on ${usedOn}.`,
    },
    { status: 200 }
  );
}
