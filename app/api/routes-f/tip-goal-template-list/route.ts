/**
 * Tip Goal Template List — issue #2153
 *
 * GET ?creator_id=  -> lists a creator's saved tip-goal templates (from the
 * sibling tip-goal-template-save route, issue #2152). Owner-only: templates
 * are an unpublished creator draft list, not public data.
 *
 * Scope: all files live inside app/api/routes-f/tip-goal-template-list/,
 * except for reading the shared store owned by tip-goal-template-save.
 */
import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { listTemplates } from "@/app/api/routes-f/tip-goal-template-save/store";

export async function GET(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) {
    return session.response;
  }

  const creator_id = new URL(req.url).searchParams.get("creator_id");
  if (!creator_id) {
    return NextResponse.json({ error: "creator_id is required" }, { status: 400 });
  }

  if (session.userId !== creator_id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({ creator_id, templates: listTemplates(creator_id) });
}
