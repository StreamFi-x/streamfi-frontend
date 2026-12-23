/**
 * GET /api/routes-f/creator-analytics-benchmark-peers?metric=revenue
 *
 * Returns the authenticated creator's own metric value alongside anonymized
 * aggregate stats (average, median, p75, p90) for their peer group, plus
 * their percentile rank within it. The peer group's individual members are
 * never exposed — only aggregates.
 *
 * Query params:
 *   metric — required. "revenue" | "viewers" | "chat_engagement"
 *
 * Response 200:
 *   { creator_id, metric, creator_value, peer_group: { ... }, percentile_rank }
 *
 * Error responses:
 *   400 — missing/invalid metric
 *   401 — unauthenticated
 *   404 — no creator record, no value for that metric, or no peer data
 */
import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import type { BenchmarkMetric } from "./types";
import { getCreator, getPeerGroupStats, percentileRank } from "./store";

const VALID_METRICS: BenchmarkMetric[] = ["revenue", "viewers", "chat_engagement"];

function isValidMetric(value: string | null): value is BenchmarkMetric {
  return value !== null && (VALID_METRICS as string[]).includes(value);
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) {
    return session.response;
  }

  const metric = req.nextUrl.searchParams.get("metric");
  if (!isValidMetric(metric)) {
    return NextResponse.json(
      { error: `metric is required and must be one of: ${VALID_METRICS.join(", ")}` },
      { status: 400 }
    );
  }

  const creator = getCreator(session.userId);
  if (!creator) {
    return NextResponse.json({ error: "No creator record found" }, { status: 404 });
  }

  const creatorValue = creator.values[metric];
  if (creatorValue === undefined) {
    return NextResponse.json(
      { error: `No ${metric} data recorded for this creator` },
      { status: 404 }
    );
  }

  const peerGroup = getPeerGroupStats(creator.peer_group, metric, session.userId);
  if (!peerGroup) {
    return NextResponse.json(
      { error: "No peer data available for this creator's peer group" },
      { status: 404 }
    );
  }

  const rank = percentileRank(creator.peer_group, metric, session.userId, creatorValue);

  return NextResponse.json({
    creator_id: session.userId,
    metric,
    creator_value: creatorValue,
    peer_group: peerGroup,
    percentile_rank: rank,
  });
}
