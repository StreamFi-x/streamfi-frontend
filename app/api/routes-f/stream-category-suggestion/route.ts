/**
 * GET  /api/routes-f/stream-category-suggestion?query=<str>&limit=<n>
 *   → returns category suggestions matching the query (public)
 *
 * POST /api/routes-f/stream-category-suggestion
 *   body: { creator_id, suggested_category, current_category? }
 *   → submits a custom category suggestion. Authenticated; creator_id must match session.
 *
 * GET  /api/routes-f/stream-category-suggestion?creator_id=<uuid>
 *   → returns all suggestions submitted by a creator (authenticated, must be creator)
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifySession } from "@/lib/auth/verify-session";
import { validateBody } from "@/app/api/routes-f/_lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ---------------------------------------------------------------------------
// Built-in category catalog
// ---------------------------------------------------------------------------

export const CATEGORIES = [
  "Gaming", "Just Chatting", "Music", "Sports", "Art",
  "Science & Technology", "Travel & Outdoors", "Food & Drink",
  "Fitness & Health", "Educational", "Politics", "ASMR",
  "Crypto & Web3", "Film & TV", "Tabletop RPGs",
];

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface CategorySuggestion {
  suggestion_id: string;
  creator_id: string;
  suggested_category: string;
  current_category: string | null;
  submitted_at: string;
}

export const suggestions = new Map<string, CategorySuggestion>();

// ---------------------------------------------------------------------------
// Schemas
// ---------------------------------------------------------------------------

const postSchema = z.object({
  creator_id: z.string().uuid(),
  suggested_category: z.string().min(2).max(80),
  current_category: z.string().max(80).optional(),
});

const getQuerySchema = z.object({
  query: z.string().min(1).optional(),
  creator_id: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(20).default(10),
});

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

export async function GET(req: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get("query") ?? "";
  const creatorId = searchParams.get("creator_id") ?? "";
  const limit = Math.min(20, Math.max(1, parseInt(searchParams.get("limit") ?? "10", 10)));

  // creator_id lookup — requires auth
  if (creatorId) {
    const session = await verifySession(req);
    if (!session.ok) return session.response;
    if (creatorId !== session.userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const creatorSuggestions = Array.from(suggestions.values())
      .filter(s => s.creator_id === creatorId)
      .slice(0, limit);
    return NextResponse.json({ suggestions: creatorSuggestions });
  }

  // query-based catalog search — public
  if (!query) {
    return NextResponse.json({ error: "query or creator_id is required" }, { status: 400 });
  }

  const matched = CATEGORIES
    .filter(c => c.toLowerCase().includes(query.toLowerCase()))
    .slice(0, limit);

  return NextResponse.json({ categories: matched, total: matched.length });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  const bodyResult = await validateBody(req, postSchema);
  if (bodyResult instanceof NextResponse) return bodyResult;
  const { creator_id, suggested_category, current_category } = bodyResult.data;

  if (creator_id !== session.userId) {
    return NextResponse.json({ error: "creator_id must match the authenticated user" }, { status: 403 });
  }

  const suggestion: CategorySuggestion = {
    suggestion_id: crypto.randomUUID(),
    creator_id,
    suggested_category,
    current_category: current_category ?? null,
    submitted_at: new Date().toISOString(),
  };

  suggestions.set(suggestion.suggestion_id, suggestion);
  return NextResponse.json({ suggestion }, { status: 201 });
}
