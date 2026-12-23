/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { GET } from "../route";
import { findGaps, detectLowlights } from "../lowlights";
import { getLastSessionForCreator } from "../seed";
import type { LastSession } from "../types";

function makeReq(query: string): NextRequest {
  return new NextRequest(`http://localhost/api/routes-f/stream-lowlight-reel${query}`);
}

describe("findGaps", () => {
  it("finds no gaps for a session with fewer than 2 events", () => {
    const session: LastSession = {
      creator_id: "c-empty",
      stream_id: "s-empty",
      ended_at: "2026-01-01T00:00:00.000Z",
      duration_seconds: 120,
      chat_events: [],
      tip_events: [],
    };
    expect(findGaps(session)).toHaveLength(0);
  });

  it("ignores gaps shorter than the 30s dead-air threshold", () => {
    const session: LastSession = {
      creator_id: "c-test",
      stream_id: "s-test",
      ended_at: "2026-01-01T00:00:00.000Z",
      duration_seconds: 60,
      chat_events: [{ offset_seconds: 5 }, { offset_seconds: 25 }, { offset_seconds: 40 }],
      tip_events: [],
    };
    expect(findGaps(session)).toHaveLength(0);
  });

  it("reports a gap that meets the threshold, across both chat and tip events", () => {
    const session: LastSession = {
      creator_id: "c-test",
      stream_id: "s-test",
      ended_at: "2026-01-01T00:00:00.000Z",
      duration_seconds: 100,
      chat_events: [{ offset_seconds: 5 }],
      tip_events: [{ offset_seconds: 50 }],
    };
    const gaps = findGaps(session);
    expect(gaps).toEqual([{ start: 5, end: 50, duration: 45 }]);
  });
});

describe("detectLowlights for creator-101's last session", () => {
  const session = getLastSessionForCreator("creator-101")!;

  it("returns at most 5 lowlights", () => {
    expect(detectLowlights(session).length).toBeLessThanOrEqual(5);
  });

  it("finds the 200s dead-air stretch from 50s to 250s", () => {
    const lowlights = detectLowlights(session);
    expect(lowlights).toEqual([
      { start_seconds: 50, end_seconds: 250, score: 200, reason: "extended dead air" },
    ]);
  });

  it("is sorted chronologically by start time", () => {
    const lowlights = detectLowlights(session);
    for (let i = 1; i < lowlights.length; i++) {
      expect(lowlights[i].start_seconds).toBeGreaterThan(lowlights[i - 1].start_seconds);
    }
  });
});

describe("detectLowlights for creator-102's last session", () => {
  it("returns no lowlights when activity never goes quiet for 30s+", () => {
    const session = getLastSessionForCreator("creator-102")!;
    expect(detectLowlights(session)).toEqual([]);
  });
});

describe("GET /api/routes-f/stream-lowlight-reel", () => {
  it("returns 400 when creator_id is missing", async () => {
    const res = await GET(makeReq(""));
    expect(res.status).toBe(400);
  });

  it("returns 404 for an unknown creator_id", async () => {
    const res = await GET(makeReq("?creator_id=nope"));
    expect(res.status).toBe(404);
  });

  it("returns lowlights for a creator with a dead-air stretch", async () => {
    const res = await GET(makeReq("?creator_id=creator-101"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.creator_id).toBe("creator-101");
    expect(body.stream_id).toBe("stream-ll-1");
    expect(Array.isArray(body.lowlights)).toBe(true);
    expect(body.lowlights.length).toBeGreaterThan(0);
  });

  it("returns an empty lowlights array for a session with no events at all", async () => {
    const res = await GET(makeReq("?creator_id=creator-103"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.lowlights).toEqual([]);
  });
});
