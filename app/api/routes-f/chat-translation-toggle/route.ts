import { NextRequest, NextResponse } from "next/server";
import { sql } from "@vercel/postgres";
import { verifySession } from "@/lib/auth/verify-session";
import { validateBody, validateQuery } from "@/app/api/routes-f/_lib/validate";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SUPPORTED_LANGUAGES = ["en", "es", "fr", "de", "pt", "ja", "ko", "zh"] as const;

const toggleSchema = z.object({
  stream_id: z.string().min(1),
  target_languages: z.array(z.enum(SUPPORTED_LANGUAGES)).min(1).max(SUPPORTED_LANGUAGES.length).optional(),
});

const streamIdQuerySchema = z.object({
  stream_id: z.string().min(1),
});

async function getStreamOwner(stream_id: string): Promise<string | null> {
  const { rows } = await sql`
    SELECT creator_id FROM streams WHERE id = ${stream_id}
  `;
  return rows.length > 0 ? rows[0].creator_id : null;
}

/**
 * GET /api/routes-f/chat-translation-toggle?stream_id=<id>
 * Read the current live-chat translation config for a stream.
 */
export async function GET(req: NextRequest) {
  const queryResult = validateQuery(req, streamIdQuerySchema);
  if (queryResult instanceof NextResponse) {
    return queryResult;
  }

  const { stream_id } = queryResult.data;

  try {
    const { rows } = await sql`
      SELECT enabled, target_languages FROM chat_translation_settings WHERE stream_id = ${stream_id}
    `;

    if (rows.length === 0) {
      return NextResponse.json({ stream_id, enabled: false, target_languages: [] });
    }

    return NextResponse.json({
      stream_id,
      enabled: rows[0].enabled,
      target_languages: rows[0].target_languages ?? [],
    });
  } catch (error) {
    console.error("[Chat Translation Toggle API] Error reading config:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/**
 * POST /api/routes-f/chat-translation-toggle
 * Enable live-chat translation for a stream, into one or more target languages.
 */
export async function POST(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) {
    return session.response;
  }

  const bodyResult = await validateBody(req, toggleSchema);
  if (bodyResult instanceof NextResponse) {
    return bodyResult;
  }

  const { stream_id, target_languages } = bodyResult.data;
  const languages = target_languages ?? ["en"];

  try {
    const ownerId = await getStreamOwner(stream_id);
    if (ownerId === null) {
      return NextResponse.json({ error: "Stream not found" }, { status: 404 });
    }

    if (ownerId !== session.userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await sql`
      INSERT INTO chat_translation_settings (stream_id, enabled, target_languages, created_at)
      VALUES (${stream_id}, true, ${JSON.stringify(languages)}, CURRENT_TIMESTAMP)
      ON CONFLICT (stream_id)
      DO UPDATE SET enabled = true, target_languages = ${JSON.stringify(languages)}, updated_at = CURRENT_TIMESTAMP
    `;

    return NextResponse.json({ stream_id, enabled: true, target_languages: languages });
  } catch (error) {
    console.error("[Chat Translation Toggle API] Error enabling translation:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/**
 * DELETE /api/routes-f/chat-translation-toggle
 * Disable live-chat translation for a stream.
 */
export async function DELETE(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) {
    return session.response;
  }

  const bodyResult = await validateBody(req, streamIdQuerySchema);
  if (bodyResult instanceof NextResponse) {
    return bodyResult;
  }

  const { stream_id } = bodyResult.data;

  try {
    const ownerId = await getStreamOwner(stream_id);
    if (ownerId === null) {
      return NextResponse.json({ error: "Stream not found" }, { status: 404 });
    }

    if (ownerId !== session.userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await sql`
      UPDATE chat_translation_settings
      SET enabled = false, updated_at = CURRENT_TIMESTAMP
      WHERE stream_id = ${stream_id}
    `;

    return NextResponse.json({ stream_id, enabled: false });
  } catch (error) {
    console.error("[Chat Translation Toggle API] Error disabling translation:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
