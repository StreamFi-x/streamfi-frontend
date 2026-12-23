import type { EngagementBucket, EngagementEvent } from "./types";

/** In-memory engagement events. Exported so tests can reset between runs. */
export const events: EngagementEvent[] = [];

const SEED: EngagementEvent[] = [
  { stream_id: "stream_1", offset_seconds: 5, type: "chat_message" },
  { stream_id: "stream_1", offset_seconds: 8, type: "chat_message" },
  { stream_id: "stream_1", offset_seconds: 12, type: "reaction" },
  { stream_id: "stream_1", offset_seconds: 65, type: "tip" },
  { stream_id: "stream_1", offset_seconds: 70, type: "chat_message" },
  { stream_id: "stream_2", offset_seconds: 3, type: "reaction" },
];

function seedStore(): void {
  events.length = 0;
  events.push(...SEED.map(e => ({ ...e })));
}

seedStore();

export function resetStore(): void {
  seedStore();
}

export function addEvent(event: EngagementEvent): void {
  events.push(event);
}

/**
 * Buckets a stream's engagement events into fixed-size windows along its
 * timeline, counting each event type per bucket.
 */
export function buildOverlay(
  streamId: string,
  bucketSizeSeconds: number
): { buckets: EngagementBucket[]; peakBucketStartSeconds: number | null } {
  const streamEvents = events.filter(e => e.stream_id === streamId);
  if (streamEvents.length === 0) {
    return { buckets: [], peakBucketStartSeconds: null };
  }

  const bucketsByStart = new Map<number, EngagementBucket>();

  for (const event of streamEvents) {
    const bucketStart = Math.floor(event.offset_seconds / bucketSizeSeconds) * bucketSizeSeconds;
    let bucket = bucketsByStart.get(bucketStart);
    if (!bucket) {
      bucket = {
        bucket_start_seconds: bucketStart,
        chat_messages: 0,
        reactions: 0,
        tips: 0,
        total: 0,
      };
      bucketsByStart.set(bucketStart, bucket);
    }

    if (event.type === "chat_message") bucket.chat_messages += 1;
    else if (event.type === "reaction") bucket.reactions += 1;
    else if (event.type === "tip") bucket.tips += 1;
    bucket.total += 1;
  }

  const buckets = [...bucketsByStart.values()].sort(
    (a, b) => a.bucket_start_seconds - b.bucket_start_seconds
  );

  const peak = buckets.reduce((max, b) => (b.total > max.total ? b : max), buckets[0]);

  return { buckets, peakBucketStartSeconds: peak.bucket_start_seconds };
}
