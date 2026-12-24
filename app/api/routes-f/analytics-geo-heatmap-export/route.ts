/**
 * GET /api/routes-f/analytics-geo-heatmap-export (#2166)
 *
 * Exports a channel owner's viewer-by-country breakdown as CSV, suitable for
 * rendering an offline geo heatmap. Scoped to the requesting channel owner's
 * own streams, same ownership model as analytics-viewer-geo.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  readFromReplica,
  ReplicaUnavailableError,
  replicaUnavailableResponse,
} from "@/lib/db/replica";
import { verifySession } from "@/lib/auth/verify-session";
import { validateQuery } from "@/app/api/routes-f/_lib/validate";

const MAX_RANGE_DAYS = 90;
const DEFAULT_RANGE_DAYS = 30;

const querySchema = z.object({
  channel: z.string().uuid(),
  days: z.coerce.number().int().min(1).max(MAX_RANGE_DAYS).default(DEFAULT_RANGE_DAYS),
});

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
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

  const { channel, days } = queryResult.data;

  try {
    const result = await readFromReplica(
      "routes-f.analytics-geo-heatmap-export",
      async db => {
        const channelResult = await db`
          SELECT id FROM users WHERE id = ${channel} AND deleted_at IS NULL LIMIT 1
        `;

        if (channelResult.rows.length === 0) {
          return { status: 404 as const };
        }

        if (channel !== session.userId) {
          return { status: 403 as const };
        }

        const geoResult = await db<{
          country: string | null;
          viewer_count: number;
        }>`
          SELECT
            sv.country AS country,
            COUNT(DISTINCT COALESCE(sv.user_id::text, sv.session_id)) ::int AS viewer_count
          FROM stream_viewers sv
          JOIN stream_sessions ss ON ss.id = sv.stream_session_id
          WHERE ss.user_id = ${channel}
            AND sv.joined_at >= NOW() - (${days}::text || ' days')::interval
          GROUP BY sv.country
          ORDER BY viewer_count DESC
        `;
        return { status: 200 as const, rows: geoResult.rows };
      },
      { request: req }
    );

    if (result.status === 404) {
      return NextResponse.json({ error: "Channel not found" }, { status: 404 });
    }
    if (result.status === 403) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const maxCount = result.rows.reduce((max, row) => Math.max(max, row.viewer_count), 0);

    const lines = ["country,viewer_count,intensity"];
    for (const row of result.rows) {
      const country = row.country ?? "unknown";
      const intensity = maxCount > 0 ? Math.round((row.viewer_count / maxCount) * 100) : 0;
      lines.push(`${csvEscape(country)},${row.viewer_count},${intensity}`);
    }

    return new NextResponse(lines.join("\n") + "\n", {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="geo-heatmap-${channel}.csv"`,
      },
    });
  } catch (error) {
    if (error instanceof ReplicaUnavailableError) {
      return replicaUnavailableResponse();
    }
    console.error("[routes-f/analytics-geo-heatmap-export] GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
