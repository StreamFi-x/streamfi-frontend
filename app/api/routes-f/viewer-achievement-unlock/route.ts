/**
 * GET /api/routes-f/viewer-achievement-unlock?viewer_id=<id>
 *
 * Lists a viewer's unlocked achievements. Viewer-only.
 *
 * POST /api/routes-f/viewer-achievement-unlock
 * Body: { viewer_id, achievement_id }
 *
 * Unlocks one achievement from ../viewer-achievement-catalog for a viewer.
 * Idempotent: unlocking an already-unlocked achievement returns the
 * existing unlock rather than erroring or duplicating it. Viewer-only.
 */
import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { getAchievementById } from "../viewer-achievement-catalog/seed";
import { isUnlocked, listUnlocked, unlock } from "./store";
import type { GetUnlockedResponse, UnlockAchievementBody } from "./types";

export async function GET(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) {return session.response;}

  const { searchParams } = new URL(req.url);
  const viewer_id = searchParams.get("viewer_id");

  if (!viewer_id) {
    return NextResponse.json({ error: "viewer_id is required" }, { status: 400 });
  }
  if (session.userId !== viewer_id) {
    return NextResponse.json(
      { error: "only the viewer can see their own unlocked achievements" },
      { status: 403 }
    );
  }

  return NextResponse.json({
    viewer_id,
    unlocked: listUnlocked(viewer_id),
  } satisfies GetUnlockedResponse);
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) {return session.response;}

  let body: UnlockAchievementBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid JSON body" }, { status: 400 });
  }

  const { viewer_id, achievement_id } = body;

  if (!viewer_id || typeof viewer_id !== "string") {
    return NextResponse.json({ error: "viewer_id is required" }, { status: 400 });
  }
  if (!achievement_id || typeof achievement_id !== "string") {
    return NextResponse.json({ error: "achievement_id is required" }, { status: 400 });
  }
  if (session.userId !== viewer_id) {
    return NextResponse.json(
      { error: "only the viewer can unlock achievements for themselves" },
      { status: 403 }
    );
  }

  const achievement = getAchievementById(achievement_id);
  if (!achievement) {
    return NextResponse.json(
      { error: `unknown achievement_id: ${achievement_id}` },
      { status: 404 }
    );
  }

  const alreadyUnlocked = isUnlocked(viewer_id, achievement_id);
  const entry = unlock(viewer_id, achievement_id);

  return NextResponse.json(
    { viewer_id, ...entry },
    { status: alreadyUnlocked ? 200 : 201 }
  );
}
