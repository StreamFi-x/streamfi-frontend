import { NextRequest, NextResponse } from "next/server";
import { sql } from "@vercel/postgres";
import { verifySession } from "@/lib/auth/verify-session";
import { validateBody, validateQuery } from "@/app/api/routes-f/_lib/validate";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SEVERITY_LEVELS = ["off", "low", "medium", "high"] as const;
export type ProfanitySeverity = (typeof SEVERITY_LEVELS)[number];

const DEFAULT_SEVERITY: ProfanitySeverity = "medium";

const configSchema = z.object({
  stream_id: z.string().min(1),
  severity: z.enum(SEVERITY_LEVELS),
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
 * GET /api/routes-f/chat-profanity-severity-config?stream_id=<id>
 * Read the current chat-profanity-filter severity for a stream.
 * Defaults to "medium" for streams that have never set one.
 */
export async function GET(req: NextRequest) {
  const queryResult = validateQuery(req, streamIdQuerySchema);
  if (queryResult instanceof NextResponse) {
    return queryResult;
  }

  const { stream_id } = queryResult.data;

  try {
    const { rows } = await sql`
      SELECT severity FROM chat_profanity_settings WHERE stream_id = ${stream_id}
    `;

    const severity: ProfanitySeverity = rows.length > 0 ? rows[0].severity : DEFAULT_SEVERITY;
    return NextResponse.json({ stream_id, severity });
  } catch (error) {
    console.error("[Chat Profanity Severity Config API] Error reading config:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/**
 * PUT /api/routes-f/chat-profanity-severity-config
 * Set the chat-profanity-filter severity for a stream. Owner-only.
 */
export async function PUT(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) {
    return session.response;
  }

  const bodyResult = await validateBody(req, configSchema);
  if (bodyResult instanceof NextResponse) {
    return bodyResult;
  }

  const { stream_id, severity } = bodyResult.data;

  try {
    const ownerId = await getStreamOwner(stream_id);
    if (ownerId === null) {
      return NextResponse.json({ error: "Stream not found" }, { status: 404 });
    }

    if (ownerId !== session.userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await sql`
      INSERT INTO chat_profanity_settings (stream_id, severity, created_at)
      VALUES (${stream_id}, ${severity}, CURRENT_TIMESTAMP)
      ON CONFLICT (stream_id)
      DO UPDATE SET severity = ${severity}, updated_at = CURRENT_TIMESTAMP
    `;

    return NextResponse.json({ stream_id, severity });
  } catch (error) {
    console.error("[Chat Profanity Severity Config API] Error setting config:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
