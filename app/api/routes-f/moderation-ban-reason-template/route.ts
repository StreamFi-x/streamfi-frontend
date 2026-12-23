/**
 * GET /api/routes-f/moderation-ban-reason-template
 *   Returns the authenticated creator's saved ban-reason templates, used to
 *   speed up applying a canned reason when banning a chat user.
 *
 *   Response 200: { templates: BanReasonTemplate[] }
 *
 * POST /api/routes-f/moderation-ban-reason-template
 *   Creates a new ban-reason template for the authenticated creator.
 *
 *   Body: { creator_id, label, message }
 *
 *   Response 201: BanReasonTemplate
 *
 *   Error responses:
 *     400 — missing/invalid label or message
 *     401 — unauthenticated
 *     403 — creator_id does not match the authenticated session
 */
import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import type { CreateBanReasonTemplateBody } from "./types";
import { createTemplate, listTemplates } from "./store";

const MAX_LABEL_LENGTH = 60;
const MAX_MESSAGE_LENGTH = 500;

export async function GET(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) {
    return session.response;
  }

  return NextResponse.json({ templates: listTemplates(session.userId) });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) {
    return session.response;
  }

  let body: CreateBanReasonTemplateBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { creator_id, label, message } = body;

  if (!creator_id || typeof creator_id !== "string") {
    return NextResponse.json({ error: "creator_id is required" }, { status: 400 });
  }

  if (creator_id !== session.userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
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

  if (!message || typeof message !== "string" || message.trim().length === 0) {
    return NextResponse.json({ error: "message is required" }, { status: 400 });
  }

  if (message.length > MAX_MESSAGE_LENGTH) {
    return NextResponse.json(
      { error: `message must be at most ${MAX_MESSAGE_LENGTH} characters` },
      { status: 400 }
    );
  }

  const template = createTemplate(creator_id, label.trim(), message.trim());

  return NextResponse.json(template, { status: 201 });
}
