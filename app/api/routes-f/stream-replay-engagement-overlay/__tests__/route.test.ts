/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { GET } from "../route";
import { resetStore } from "../store";

function makeRequest(query: string) {
  return new NextRequest(`http://localhost/api/routes-f/stream-replay-engagement-overlay${query}`);
}

describe("routes-f stream-replay-engagement-overlay", () => {
  beforeEach(() => {
    resetStore();
  });

  it("returns 400 when stream_id is missing", async () => {
    const res = await GET(makeRequest(""));
    expect(res.status).toBe(400);
  });

  it("returns 400 for a non-positive bucket_size_seconds", async () => {
    const res = await GET(makeRequest("?stream_id=stream_1&bucket_size_seconds=0"));
    expect(res.status).toBe(400);
  });

  it("returns 400 for a bucket_size_seconds above the max", async () => {
    const res = await GET(makeRequest("?stream_id=stream_1&bucket_size_seconds=3601"));
    expect(res.status).toBe(400);
  });

  it("returns an empty overlay with a null peak for a stream with no events", async () => {
    const res = await GET(makeRequest("?stream_id=stream_unknown"));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.buckets).toEqual([]);
    expect(body.peak_bucket_start_seconds).toBeNull();
  });

  it("buckets events into fixed windows and counts each type", async () => {
    const res = await GET(makeRequest("?stream_id=stream_1&bucket_size_seconds=30"));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.bucket_size_seconds).toBe(30);

    const firstBucket = body.buckets.find((b: { bucket_start_seconds: number }) => b.bucket_start_seconds === 0);
    expect(firstBucket).toEqual({
      bucket_start_seconds: 0,
      chat_messages: 2,
      reactions: 1,
      tips: 0,
      total: 3,
    });
  });

  it("reports the bucket with the most total engagement as the peak", async () => {
    const res = await GET(makeRequest("?stream_id=stream_1&bucket_size_seconds=30"));
    const body = await res.json();

    // offsets 5,8,12 -> bucket 0 (3 events); offsets 65,70 -> bucket 60 (2 events)
    expect(body.peak_bucket_start_seconds).toBe(0);
  });

  it("scopes results to the requested stream only", async () => {
    const res = await GET(makeRequest("?stream_id=stream_2&bucket_size_seconds=30"));
    const body = await res.json();

    expect(body.buckets).toHaveLength(1);
    expect(body.buckets[0].reactions).toBe(1);
  });
});
