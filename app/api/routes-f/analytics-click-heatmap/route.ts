/**
 * GET /api/routes-f/analytics-click-heatmap
 *
 * Returns a bucketed heatmap of clicks on a creator's channel/streams for the
 * authenticated channel owner. Click coordinates are normalized to [0, 1] and
 * grouped into a configurable grid so a UI can render a density heatmap.
 *
 * Query params:
 *   channel      - required. Channel owner's UUID.
 *   days         - optional. Look-back window in days (1-90, default 30).
 *   stream_id    - optional. Restrict the heatmap to one stream session.
 *   grid_width   - optional. Number of horizontal cells (1-64, default 24).
 *   grid_height  - optional. Number of vertical cells (1-64, default 16).
 *
 * POST /api/routes-f/analytics-click-heatmap
 *
 * Records a single authenticated click event for a channel. Coordinates are
 * normalized click positions in the range 0..1 relative to the tracked area.
 */
import { NextRequest, NextResponse } from "next/server";
import { sql } from "@vercel/postgres";
import { z } from "zod";
import {
  markRecentWrite,
  readFromReplica,
  ReplicaUnavailableError,
  replicaUnavailableResponse,
} from "@/lib/db/replica";
import { verifySession } from "@/lib/auth/verify-session";
import {
  validateBody,
  validateQuery,
} from "@/app/api/routes-f/_lib/validate";
import { CACHE_POLICIES } from "@/lib/cache";
import { ensureClickEventsSchema } from "./_lib/db";

const MAX_RANGE_DAYS = 90;
const DEFAULT_RANGE_DAYS = 30;
const MAX_GRID_DIMENSION = 64;
const DEFAULT_GRID_WIDTH = 24;
const DEFAULT_GRID_HEIGHT = 16;

const querySchema = z.object({
  channel: z.string().uuid(),
  days: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_RANGE_DAYS)
    .default(DEFAULT_RANGE_DAYS),
  stream_id: z.string().uuid().optional(),
  grid_width: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_GRID_DIMENSION)
    .default(DEFAULT_GRID_WIDTH),
  grid_height: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_GRID_DIMENSION)
    .default(DEFAULT_GRID_HEIGHT),
});

const recordClickSchema = z.object({
  channel: z.string().uuid(),
  stream_id: z.string().uuid().optional(),
  x: z.number().finite().min(0).max(1),
  y: z.number().finite().min(0).max(1),
});

export interface ClickHeatmapCell {
  x: number;
  y: number;
  clicks: number;
}

export interface ClickHeatmapResponse {
  channel: string;
  stream_id: string | null;
  range_days: number;
  grid_width: number;
  grid_height: number;
  total_clicks: number;
  cells: ClickHeatmapCell[];
  peak: ClickHeatmapCell | null;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) {
    return session.response;
  }

  const queryResult = await validateQuery(req, querySchema);
  if (queryResult instanceof NextResponse) {
    return queryResult;
  }

  const { channel, days, stream_id, grid_width, grid_height } =
    queryResult.data;

  try {
    await ensureClickEventsSchema();

    const result = await readFromReplica(
      "routes-f.analytics-click-heatmap",
      async db => {
        const channelResult = await db`
          SELECT id FROM users WHERE id = ${channel} AND deleted_at IS NULL LIMIT 1
        `;

        if (channelResult.rows.length === 0) {
          return { status: 404 as const };
        }

        // Only the channel owner may view their own click heatmap.
        if (channel !== session.userId) {
          return { status: 403 as const };
        }

        const clickResult = await db<ClickHeatmapCell>`
          SELECT
            LEAST(FLOOR(x * ${grid_width})::int, ${grid_width - 1}) AS x,
            LEAST(FLOOR(y * ${grid_height})::int, ${grid_height - 1}) AS y,
            COUNT(*)::int AS clicks
          FROM route_f_click_events
          WHERE channel_id = ${channel}
            AND clicked_at >= NOW() - (${days}::text || ' days')::interval
            AND (
              ${stream_id ?? null}::uuid IS NULL
              OR stream_id = ${stream_id ?? null}::uuid
            )
          GROUP BY 1, 2
          ORDER BY clicks DESC, y ASC, x ASC
        `;

        return { status: 200 as const, rows: clickResult.rows };
      },
      { request: req }
    );

    if (result.status === 404) {
      return NextResponse.json({ error: "Channel not found" }, { status: 404 });
    }
    if (result.status === 403) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const cells: ClickHeatmapCell[] = result.rows.map(cell => ({
      x: Number(cell.x),
      y: Number(cell.y),
      clicks: Number(cell.clicks),
    }));
    const totalClicks = cells.reduce((sum, cell) => sum + cell.clicks, 0);

    const response: ClickHeatmapResponse = {
      channel,
      stream_id: stream_id ?? null,
      range_days: days,
      grid_width,
      grid_height,
      total_clicks: totalClicks,
      cells,
      peak: cells[0] ?? null,
    };

    return NextResponse.json(response, {
      headers: {
        "Cache-Control": CACHE_POLICIES.privateAnalytics.cacheControl,
      },
    });
  } catch (error) {
    if (error instanceof ReplicaUnavailableError) {
      return replicaUnavailableResponse();
    }
    console.error("[routes-f/analytics-click-heatmap] GET error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) {
    return session.response;
  }

  const bodyResult = await validateBody(req, recordClickSchema);
  if (bodyResult instanceof NextResponse) {
    return bodyResult;
  }

  const { channel, stream_id, x, y } = bodyResult.data;

  try {
    await ensureClickEventsSchema();

    const channelResult = await sql`
      SELECT id FROM users WHERE id = ${channel} AND deleted_at IS NULL LIMIT 1
    `;
    if (channelResult.rows.length === 0) {
      return NextResponse.json({ error: "Channel not found" }, { status: 404 });
    }

    if (stream_id) {
      const streamResult = await sql`
        SELECT id FROM stream_sessions
        WHERE id = ${stream_id} AND user_id = ${channel}
        LIMIT 1
      `;
      if (streamResult.rows.length === 0) {
        return NextResponse.json({ error: "Stream not found" }, { status: 404 });
      }
    }

    const { rows } = await sql<{
      id: string;
      channel_id: string;
      stream_id: string | null;
      x: number;
      y: number;
      clicked_at: string;
    }>`
      INSERT INTO route_f_click_events (channel_id, stream_id, viewer_id, x, y)
      VALUES (
        ${channel},
        ${stream_id ?? null},
        ${session.userId},
        ${x},
        ${y}
      )
      RETURNING
        id,
        channel_id,
        stream_id,
        x::float8 AS x,
        y::float8 AS y,
        clicked_at
    `;

    return markRecentWrite(NextResponse.json(rows[0], { status: 201 }));
  } catch (error) {
    console.error("[routes-f/analytics-click-heatmap] POST error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
