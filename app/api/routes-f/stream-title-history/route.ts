/**
 * GET  /api/routes-f/stream-title-history?creator_id=<uuid>&limit=<n>
 *   → returns the last N stream titles for a creator (public, capped at 50)
 *
 * POST /api/routes-f/stream-title-history
 *   body: { creator_id, title }
 *   → records a new title entry. Authenticated; caller must be creator_id.
 *
 * DELETE /api/routes-f/stream-title-history?creator_id=<uuid>&entry_id=<uuid>
 *   → removes a single entry. Authenticated; caller must be creator_id.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifySession } from "@/lib/auth/verify-session";
import { validateBody, validateQuery } from "@/app/api/routes-f/_lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface TitleEntry {
  entry_id: string;
  creator_id: string;
  title: string;
  recorded_at: string;
}

// Exported for test resets — keyed by creator_id, ordered newest-first
export const titleHistory = new Map<string, TitleEntry[]>();

const MAX_HISTORY = 100; // hard cap per creator
const MAX_LIMIT   = 50;  // max entries returned per GET

// ---------------------------------------------------------------------------
// Schemas
// ---------------------------------------------------------------------------

const getQuerySchema = z.object({
  creator_id: z.string().uuid(),
  limit: z.coerce.number().int().min(1).max(MAX_LIMIT).default(20),
});

const postSchema = z.object({
  creator_id: z.string().uuid(),
  title: z.string().min(1).max(140),
});

const deleteQuerySchema = z.object({
  creator_id: z.string().uuid(),
  entry_id: z.string().uuid(),
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function generateId(): string {
  return crypto.randomUUID();
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

export async function GET(req: NextRequest): Promise<NextResponse> {
  const result = validateQuery(req, getQuerySchema);
  if (result instanceof NextResponse) return result;
  const { creator_id, limit } = result.data;

  const entries = (titleHistory.get(creator_id) ?? []).slice(0, limit);
  return NextResponse.json({ creator_id, entries, total: entries.length });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  const bodyResult = await validateBody(req, postSchema);
  if (bodyResult instanceof NextResponse) return bodyResult;
  const { creator_id, title } = bodyResult.data;

  if (creator_id !== session.userId) {
    return NextResponse.json(
      { error: "creator_id must match the authenticated user" },
      { status: 403 }
    );
  }

  const existing = titleHistory.get(creator_id) ?? [];

  // Avoid duplicate consecutive titles
  if (existing.length > 0 && existing[0].title === title) {
    return NextResponse.json(
      { error: "Title is identical to the most recent entry" },
      { status: 409 }
    );
  }

  const entry: TitleEntry = {
    entry_id: generateId(),
    creator_id,
    title,
    recorded_at: new Date().toISOString(),
  };

  // Prepend and enforce hard cap
  const updated = [entry, ...existing].slice(0, MAX_HISTORY);
  titleHistory.set(creator_id, updated);

  return NextResponse.json({ entry }, { status: 201 });
}

export async function DELETE(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  const result = validateQuery(req, deleteQuerySchema);
  if (result instanceof NextResponse) return result;
  const { creator_id, entry_id } = result.data;

  if (creator_id !== session.userId) {
    return NextResponse.json(
      { error: "creator_id must match the authenticated user" },
      { status: 403 }
    );
  }

  const existing = titleHistory.get(creator_id) ?? [];
  const idx = existing.findIndex(e => e.entry_id === entry_id);

  if (idx === -1) {
    return NextResponse.json({ error: "Entry not found" }, { status: 404 });
  }

  const updated = existing.filter(e => e.entry_id !== entry_id);
  titleHistory.set(creator_id, updated);

  return NextResponse.json({ success: true, entry_id });
}
