/**
 * GET  /api/routes-f/vod-thumbnail-select?vod_id=<uuid>
 *   → returns the current thumbnail selection for a VOD
 *
 * POST /api/routes-f/vod-thumbnail-select
 *   body: { vod_id, source: "frame" | "upload" | "auto", timestamp_seconds? }
 *   → sets the thumbnail. Authenticated; caller must own the VOD.
 *
 * Authentication: POST requires the caller to be the VOD owner.
 * GET is public so thumbnails are visible without login.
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

export type ThumbnailSource = "frame" | "upload" | "auto";

export interface VodThumbnail {
  vod_id: string;
  owner_id: string;
  source: ThumbnailSource;
  /** Only present when source === "frame" */
  timestamp_seconds?: number;
  /** Resolved public URL for the thumbnail */
  thumbnail_url: string;
  updated_at: string;
}

// Exported so tests can reset between runs.
export const thumbnails = new Map<string, VodThumbnail>();

// A registry of which user owns which VOD (populated by POST for testability).
export const vodOwners = new Map<string, string>();

// ---------------------------------------------------------------------------
// Validation schemas
// ---------------------------------------------------------------------------

const postSchema = z.object({
  vod_id: z.string().uuid(),
  source: z.enum(["frame", "upload", "auto"]),
  timestamp_seconds: z.number().int().nonnegative().optional(),
}).refine(
  d => !(d.source === "frame" && d.timestamp_seconds === undefined),
  { message: "timestamp_seconds is required when source is 'frame'" }
);

const getQuerySchema = z.object({
  vod_id: z.string().uuid(),
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function buildThumbnailUrl(vodId: string, source: ThumbnailSource, ts?: number): string {
  if (source === "frame" && ts !== undefined) {
    return `https://image.mux.com/${vodId}/thumbnail.webp?time=${ts}`;
  }
  if (source === "upload") {
    return `https://cdn.streamfi.io/vods/${vodId}/thumbnail-custom.webp`;
  }
  // auto
  return `https://image.mux.com/${vodId}/thumbnail.webp`;
}

// ---------------------------------------------------------------------------
// Route handlers
// ---------------------------------------------------------------------------

export async function GET(req: NextRequest): Promise<NextResponse> {
  const result = validateQuery(req, getQuerySchema);
  if (result instanceof NextResponse) return result;
  const { vod_id } = result.data;

  const thumbnail = thumbnails.get(vod_id) ?? null;
  if (!thumbnail) {
    return NextResponse.json(
      { error: "No thumbnail selection found for this VOD" },
      { status: 404 }
    );
  }

  return NextResponse.json({ thumbnail });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  const bodyResult = await validateBody(req, postSchema);
  if (bodyResult instanceof NextResponse) return bodyResult;
  const { vod_id, source, timestamp_seconds } = bodyResult.data;

  // Ownership check: if this VOD has a registered owner, enforce it.
  const ownerId = vodOwners.get(vod_id);
  if (ownerId && ownerId !== session.userId) {
    return NextResponse.json(
      { error: "Forbidden: you do not own this VOD" },
      { status: 403 }
    );
  }

  // Register ownership on first selection
  if (!ownerId) {
    vodOwners.set(vod_id, session.userId);
  }

  const thumbnail: VodThumbnail = {
    vod_id,
    owner_id: session.userId,
    source,
    thumbnail_url: buildThumbnailUrl(vod_id, source, timestamp_seconds),
    updated_at: new Date().toISOString(),
    ...(timestamp_seconds !== undefined ? { timestamp_seconds } : {}),
  };

  thumbnails.set(vod_id, thumbnail);

  return NextResponse.json({ thumbnail }, { status: 200 });
}
