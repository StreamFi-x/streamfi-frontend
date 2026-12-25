/**
 * GET    /api/routes-f/chat-followers-only-mode?creator_id=<uuid>
 *   → returns current followers-only mode config (public)
 *
 * PUT    /api/routes-f/chat-followers-only-mode
 *   body: { creator_id, enabled, min_follow_minutes? }
 *   → enables or disables followers-only chat. Authenticated; creator_id must match session.
 *
 * DELETE /api/routes-f/chat-followers-only-mode?creator_id=<uuid>
 *   → disables followers-only mode (shorthand for PUT enabled:false). Auth required.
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

export interface FollowersOnlyConfig {
  creator_id: string;
  enabled: boolean;
  /** Minimum minutes a user must have been following before they can chat */
  min_follow_minutes: number;
  updated_at: string;
}

export const configs = new Map<string, FollowersOnlyConfig>();

// ---------------------------------------------------------------------------
// Schemas
// ---------------------------------------------------------------------------

const getSchema = z.object({ creator_id: z.string().uuid() });

const putSchema = z.object({
  creator_id: z.string().uuid(),
  enabled: z.boolean(),
  min_follow_minutes: z.number().int().min(0).max(129600).default(0), // max 90 days
});

const deleteSchema = z.object({ creator_id: z.string().uuid() });

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function defaultConfig(creatorId: string): FollowersOnlyConfig {
  return {
    creator_id: creatorId,
    enabled: false,
    min_follow_minutes: 0,
    updated_at: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

export async function GET(req: NextRequest): Promise<NextResponse> {
  const result = validateQuery(req, getSchema);
  if (result instanceof NextResponse) return result;
  const config = configs.get(result.data.creator_id) ?? defaultConfig(result.data.creator_id);
  return NextResponse.json({ config });
}

export async function PUT(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  const bodyResult = await validateBody(req, putSchema);
  if (bodyResult instanceof NextResponse) return bodyResult;
  const { creator_id, enabled, min_follow_minutes } = bodyResult.data;

  if (creator_id !== session.userId) {
    return NextResponse.json({ error: "creator_id must match the authenticated user" }, { status: 403 });
  }

  const config: FollowersOnlyConfig = {
    creator_id,
    enabled,
    min_follow_minutes,
    updated_at: new Date().toISOString(),
  };

  configs.set(creator_id, config);
  return NextResponse.json({ config });
}

export async function DELETE(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  const result = validateQuery(req, deleteSchema);
  if (result instanceof NextResponse) return result;
  const { creator_id } = result.data;

  if (creator_id !== session.userId) {
    return NextResponse.json({ error: "creator_id must match the authenticated user" }, { status: 403 });
  }

  const existing = configs.get(creator_id);
  if (!existing || !existing.enabled) {
    return NextResponse.json({ error: "Followers-only mode is not currently enabled" }, { status: 409 });
  }

  const updated: FollowersOnlyConfig = { ...existing, enabled: false, updated_at: new Date().toISOString() };
  configs.set(creator_id, updated);
  return NextResponse.json({ config: updated });
}
