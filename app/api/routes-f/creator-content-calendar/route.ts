/**
 * GET /api/routes-f/creator-content-calendar
 *   Returns the authenticated creator's scheduled content entries, ordered
 *   by scheduled_for ascending.
 *
 *   Response 200: { entries: ContentCalendarEntry[] }
 *
 * POST /api/routes-f/creator-content-calendar
 *   Creates a new content calendar entry for the authenticated creator.
 *
 *   Body: { title, scheduled_for, notes? }
 *
 *   Response 201: ContentCalendarEntry
 *
 *   Error responses:
 *     400 — missing/invalid title, scheduled_for, or notes
 *     401 — unauthenticated
 */
import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import type { CreateContentCalendarEntryBody } from "./types";
import { createEntry, listEntries } from "./store";

const MAX_TITLE_LENGTH = 200;
const MAX_NOTES_LENGTH = 2000;

export async function GET(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) {
    return session.response;
  }

  return NextResponse.json({ entries: listEntries(session.userId) });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) {
    return session.response;
  }

  let body: CreateContentCalendarEntryBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { title, scheduled_for, notes } = body;

  if (!title || typeof title !== "string" || title.trim().length === 0) {
    return NextResponse.json({ error: "title is required" }, { status: 400 });
  }

  if (title.length > MAX_TITLE_LENGTH) {
    return NextResponse.json(
      { error: `title must be at most ${MAX_TITLE_LENGTH} characters` },
      { status: 400 }
    );
  }

  if (!scheduled_for || typeof scheduled_for !== "string" || Number.isNaN(Date.parse(scheduled_for))) {
    return NextResponse.json(
      { error: "scheduled_for is required and must be a valid ISO date string" },
      { status: 400 }
    );
  }

  if (notes !== undefined && (typeof notes !== "string" || notes.length > MAX_NOTES_LENGTH)) {
    return NextResponse.json(
      { error: `notes must be a string of at most ${MAX_NOTES_LENGTH} characters` },
      { status: 400 }
    );
  }

  const entry = createEntry(session.userId, title.trim(), scheduled_for, notes ?? "");

  return NextResponse.json(entry, { status: 201 });
}
