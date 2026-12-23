/**
 * GET /api/routes-f/analytics-cohort-comparison (#2167)
 *
 * Compares two viewer cohorts, each defined by a date range, for the
 * requesting channel owner's own streams: viewer count, average watch time,
 * and the share of viewers who returned across more than one stream session
 * within that range. Scoped to the requesting channel owner's own streams,
 * same ownership model as analytics-viewer-geo / analytics-daily-followers.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  readFromReplica,
  ReplicaUnavailableError,
  replicaUnavailableResponse,
  type SqlTag,
} from "@/lib/db/replica";
import { verifySession } from "@/lib/auth/verify-session";
import { validateQuery } from "@/app/api/routes-f/_lib/validate";

const querySchema = z
  .object({
    channel: z.string().uuid(),
    cohort_a_start: z.string().datetime({ offset: true }),
    cohort_a_end: z.string().datetime({ offset: true }),
    cohort_b_start: z.string().datetime({ offset: true }),
    cohort_b_end: z.string().datetime({ offset: true }),
  })
  .refine(data => data.cohort_a_start <= data.cohort_a_end, {
    message: "cohort_a_start must be before or equal to cohort_a_end",
    path: ["cohort_a_start"],
  })
  .refine(data => data.cohort_b_start <= data.cohort_b_end, {
    message: "cohort_b_start must be before or equal to cohort_b_end",
    path: ["cohort_b_start"],
  });

export interface CohortStats {
  start: string;
  end: string;
  viewer_count: number;
  avg_watch_seconds: number;
  returning_viewer_rate: number;
}

async function cohortStats(
  db: SqlTag,
  channel: string,
  start: string,
  end: string
): Promise<CohortStats> {
  const statsResult = await db<{
    viewer_count: number;
    avg_watch_seconds: number | null;
  }>`
    SELECT
      COUNT(DISTINCT COALESCE(sv.user_id::text, sv.session_id)) ::int AS viewer_count,
      AVG(EXTRACT(EPOCH FROM (COALESCE(sv.left_at, NOW()) - sv.joined_at))) AS avg_watch_seconds
    FROM stream_viewers sv
    JOIN stream_sessions ss ON ss.id = sv.stream_session_id
    WHERE ss.user_id = ${channel}
      AND sv.joined_at >= ${start}::timestamptz
      AND sv.joined_at <= ${end}::timestamptz
  `;

  const returningResult = await db<{ returning_viewers: number }>`
    SELECT COUNT(*) ::int AS returning_viewers
    FROM (
      SELECT COALESCE(sv.user_id::text, sv.session_id) AS viewer_key
      FROM stream_viewers sv
      JOIN stream_sessions ss ON ss.id = sv.stream_session_id
      WHERE ss.user_id = ${channel}
        AND sv.joined_at >= ${start}::timestamptz
        AND sv.joined_at <= ${end}::timestamptz
      GROUP BY viewer_key
      HAVING COUNT(*) > 1
    ) t
  `;

  const viewerCount = statsResult.rows[0]?.viewer_count ?? 0;
  const returningViewers = returningResult.rows[0]?.returning_viewers ?? 0;

  return {
    start,
    end,
    viewer_count: viewerCount,
    avg_watch_seconds: Math.round(statsResult.rows[0]?.avg_watch_seconds ?? 0),
    returning_viewer_rate:
      viewerCount > 0 ? Math.round((returningViewers / viewerCount) * 1000) / 1000 : 0,
  };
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

  const { channel, cohort_a_start, cohort_a_end, cohort_b_start, cohort_b_end } =
    queryResult.data;

  try {
    const result = await readFromReplica(
      "routes-f.analytics-cohort-comparison",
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

        const cohortA = await cohortStats(db, channel, cohort_a_start, cohort_a_end);
        const cohortB = await cohortStats(db, channel, cohort_b_start, cohort_b_end);

        return { status: 200 as const, cohortA, cohortB };
      },
      { request: req }
    );

    if (result.status === 404) {
      return NextResponse.json({ error: "Channel not found" }, { status: 404 });
    }
    if (result.status === 403) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { cohortA, cohortB } = result;

    return NextResponse.json({
      channel,
      cohort_a: cohortA,
      cohort_b: cohortB,
      comparison: {
        viewer_count_delta: cohortB.viewer_count - cohortA.viewer_count,
        avg_watch_seconds_delta: cohortB.avg_watch_seconds - cohortA.avg_watch_seconds,
        returning_viewer_rate_delta:
          Math.round((cohortB.returning_viewer_rate - cohortA.returning_viewer_rate) * 1000) /
          1000,
      },
    });
  } catch (error) {
    if (error instanceof ReplicaUnavailableError) {
      return replicaUnavailableResponse();
    }
    console.error("[routes-f/analytics-cohort-comparison] GET error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
