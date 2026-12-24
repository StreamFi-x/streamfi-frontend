/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { GET } from "../route";
import { resetStore } from "../store";

function makeRequest(query: string) {
  return new NextRequest(`http://localhost/api/routes-f/clip-trending-by-category${query}`);
}

describe("routes-f clip-trending-by-category", () => {
  beforeEach(() => {
    resetStore();
  });

  it("returns 400 when category is missing", async () => {
    const res = await GET(makeRequest("?window_hours=24"));
    expect(res.status).toBe(400);
  });

  it("returns 400 for a non-positive window_hours", async () => {
    const res = await GET(makeRequest("?category=gaming&window_hours=0"));
    expect(res.status).toBe(400);
  });

  it("returns 400 for a window_hours above the max", async () => {
    const res = await GET(makeRequest("?category=gaming&window_hours=169"));
    expect(res.status).toBe(400);
  });

  it("defaults to a 24h window and excludes clips outside it", async () => {
    const res = await GET(makeRequest("?category=gaming"));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.window_hours).toBe(24);
    // clip_3 is 100h old, outside the default 24h window, even though it has the most views.
    expect(body.clips.map((c: { clip_id: string }) => c.clip_id)).not.toContain("clip_3");
  });

  it("sorts clips within the window by view count descending", async () => {
    const res = await GET(makeRequest("?category=gaming"));
    const body = await res.json();

    expect(body.clips.map((c: { clip_id: string }) => c.clip_id)).toEqual(["clip_1", "clip_2"]);
  });

  it("includes older clips when the window is widened enough", async () => {
    const res = await GET(makeRequest("?category=gaming&window_hours=168"));
    const body = await res.json();

    expect(body.clips.map((c: { clip_id: string }) => c.clip_id)).toEqual(["clip_3", "clip_1", "clip_2"]);
  });

  it("returns an empty list for a category with no clips", async () => {
    const res = await GET(makeRequest("?category=cooking"));
    const body = await res.json();
    expect(body.clips).toEqual([]);
  });
});
