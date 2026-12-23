/**
 * Tip Goal Template Save — issue #2152
 *
 * POST { creator_id, title, goal_usdc } -> saves a reusable tip-goal
 * template for a creator. Saving again with the same title overwrites that
 * template's goal_usdc instead of creating a duplicate. Capped at
 * MAX_TEMPLATES_PER_CREATOR. Owner-only.
 *
 * Scope: all files live inside app/api/routes-f/tip-goal-template-save/,
 * except that the sibling tip-goal-template-list route (issue #2153) reads
 * from this module's store.
 */
import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { saveTemplate, listTemplates, MAX_TEMPLATES_PER_CREATOR, _resetStore } from "./store";
import type { SaveTemplateRequest } from "./types";

export { _resetStore };

function badRequest(msg: string) {
  return NextResponse.json({ error: msg }, { status: 400 });
}

const TITLE_MAX_LENGTH = 80;

export async function POST(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) {
    return session.response;
  }

  let body: SaveTemplateRequest;
  try {
    body = await req.json();
  } catch {
    return badRequest("Invalid JSON body");
  }

  const { creator_id, title, goal_usdc } = body;

  if (!creator_id || typeof creator_id !== "string") {
    return badRequest("creator_id is required");
  }
  if (!title || typeof title !== "string") {
    return badRequest("title is required");
  }
  if (title.length > TITLE_MAX_LENGTH) {
    return badRequest(`title must be at most ${TITLE_MAX_LENGTH} characters`);
  }
  if (typeof goal_usdc !== "number" || goal_usdc <= 0) {
    return badRequest("goal_usdc must be a positive number");
  }

  if (session.userId !== creator_id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const existing = listTemplates(creator_id);
  const alreadyHasThisTitle = existing.some((t) => t.title === title);
  if (!alreadyHasThisTitle && existing.length >= MAX_TEMPLATES_PER_CREATOR) {
    return badRequest(`You can save at most ${MAX_TEMPLATES_PER_CREATOR} templates`);
  }

  const { template, isNew } = saveTemplate({ creator_id, title, goal_usdc });
  return NextResponse.json(template, { status: isNew ? 201 : 200 });
}
