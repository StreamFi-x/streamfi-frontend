/**
 * GET /api/routes-f/stream-replay-engagement-overlay?stream_id=XXX&bucket_size_seconds=60
 *
 * Buckets a replay's chat messages, reactions, and tips into fixed-size
 * time windows so a UI can render an engagement overlay on the replay
 * scrubber, and reports the bucket with the most total engagement.
 * Public read, same as clip-density-heatmap — engagement overlays are
 * viewer-facing, not creator-private data.
 *
 * Query params:
 *   stream_id            — required.
 *   bucket_size_seconds  — optional. Positive integer, max 3600. Default 30.
 *
 * Response 200:
 *   { stream_id, bucket_size_seconds, buckets: EngagementBucket[], peak_bucket_start_seconds }
 *
 * Error responses:
 *   400 — missing stream_id, or invalid/out-of-range bucket_size_seconds
 */
import { NextRequest, NextResponse } from "next/server";
import type { EngagementOverlayResponse } from "./types";
import { buildOverlay } from "./store";

const DEFAULT_BUCKET_SIZE_SECONDS = 30;
const MAX_BUCKET_SIZE_SECONDS = 3600;

export async function GET(req: NextRequest): Promise<NextResponse> {
  const { searchParams } = req.nextUrl;
  const streamId = searchParams.get("stream_id");
  const bucketSizeRaw = searchParams.get("bucket_size_seconds");

  if (!streamId) {
    return NextResponse.json({ error: "stream_id is required" }, { status: 400 });
  }

  let bucketSizeSeconds = DEFAULT_BUCKET_SIZE_SECONDS;
  if (bucketSizeRaw !== null) {
    const parsed = Number(bucketSizeRaw);
    if (!Number.isInteger(parsed) || parsed <= 0 || parsed > MAX_BUCKET_SIZE_SECONDS) {
      return NextResponse.json(
        { error: `bucket_size_seconds must be a positive integer up to ${MAX_BUCKET_SIZE_SECONDS}` },
        { status: 400 }
      );
    }
    bucketSizeSeconds = parsed;
  }

  const { buckets, peakBucketStartSeconds } = buildOverlay(streamId, bucketSizeSeconds);

  const response: EngagementOverlayResponse = {
    stream_id: streamId,
    bucket_size_seconds: bucketSizeSeconds,
    buckets,
    peak_bucket_start_seconds: peakBucketStartSeconds,
  };

  return NextResponse.json(response);
}
