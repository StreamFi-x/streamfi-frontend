/**
 * @jest-environment node
 */
jest.mock("@vercel/postgres", () => ({ sql: jest.fn() }));

jest.mock("@/lib/auth/verify-session", () => ({
  verifySession: jest.fn(),
}));

import { NextRequest } from "next/server";
import { sql } from "@vercel/postgres";
import { verifySession } from "@/lib/auth/verify-session";
import { GET } from "../route";

const sqlMock = sql as unknown as jest.Mock;
const verifySessionMock = verifySession as jest.Mock;
const CHANNEL_ID = "550e8400-e29b-41d4-a716-446655440000";
const A_START = "2026-01-01T00:00:00Z";
const A_END = "2026-01-07T23:59:59Z";
const B_START = "2026-02-01T00:00:00Z";
const B_END = "2026-02-07T23:59:59Z";

function makeRequest(params: Record<string, string>) {
  const search = new URLSearchParams(params).toString();
  return new NextRequest(`http://localhost/api/routes-f/analytics-cohort-comparison?${search}`);
}

function mockSession(overrides?: Partial<{ userId: string }>) {
  verifySessionMock.mockResolvedValue({
    ok: true,
    userId: overrides?.userId ?? CHANNEL_ID,
    wallet: null,
    privyId: "did:privy:abc",
    username: "creator",
    email: "creator@example.com",
  });
}

function fullParams(overrides?: Record<string, string>) {
  return {
    channel: CHANNEL_ID,
    cohort_a_start: A_START,
    cohort_a_end: A_END,
    cohort_b_start: B_START,
    cohort_b_end: B_END,
    ...overrides,
  };
}

describe("routes-f analytics-cohort-comparison", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("returns 401 for unauthenticated requests", async () => {
    verifySessionMock.mockResolvedValue({
      ok: false,
      response: new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    });

    const res = await GET(makeRequest(fullParams()));

    expect(res.status).toBe(401);
  });

  it("returns 400 when channel is not a UUID", async () => {
    mockSession();

    const res = await GET(makeRequest(fullParams({ channel: "not-a-uuid" })));

    expect(res.status).toBe(400);
  });

  it("returns 400 when a cohort's start is after its end", async () => {
    mockSession();

    const res = await GET(
      makeRequest(fullParams({ cohort_a_start: A_END, cohort_a_end: A_START }))
    );

    expect(res.status).toBe(400);
  });

  it("returns 404 when the channel does not exist", async () => {
    mockSession();
    sqlMock.mockResolvedValueOnce({ rows: [] });

    const res = await GET(makeRequest(fullParams()));

    expect(res.status).toBe(404);
  });

  it("returns 403 when comparing another channel's cohorts", async () => {
    mockSession({ userId: "different-user-id" });
    sqlMock.mockResolvedValueOnce({ rows: [{ id: CHANNEL_ID }] });

    const res = await GET(makeRequest(fullParams()));

    expect(res.status).toBe(403);
  });

  it("returns stats and deltas for both cohorts", async () => {
    mockSession();
    sqlMock
      .mockResolvedValueOnce({ rows: [{ id: CHANNEL_ID }] }) // channel exists
      .mockResolvedValueOnce({ rows: [{ viewer_count: 100, avg_watch_seconds: 200 }] }) // cohort A stats
      .mockResolvedValueOnce({ rows: [{ returning_viewers: 20 }] }) // cohort A returning
      .mockResolvedValueOnce({ rows: [{ viewer_count: 150, avg_watch_seconds: 260 }] }) // cohort B stats
      .mockResolvedValueOnce({ rows: [{ returning_viewers: 45 }] }); // cohort B returning

    const res = await GET(makeRequest(fullParams()));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.cohort_a).toEqual({
      start: A_START,
      end: A_END,
      viewer_count: 100,
      avg_watch_seconds: 200,
      returning_viewer_rate: 0.2,
    });
    expect(body.cohort_b).toEqual({
      start: B_START,
      end: B_END,
      viewer_count: 150,
      avg_watch_seconds: 260,
      returning_viewer_rate: 0.3,
    });
    expect(body.comparison).toEqual({
      viewer_count_delta: 50,
      avg_watch_seconds_delta: 60,
      returning_viewer_rate_delta: 0.1,
    });
  });

  it("returns zero rates for cohorts with no viewers", async () => {
    mockSession();
    sqlMock
      .mockResolvedValueOnce({ rows: [{ id: CHANNEL_ID }] })
      .mockResolvedValueOnce({ rows: [{ viewer_count: 0, avg_watch_seconds: null }] })
      .mockResolvedValueOnce({ rows: [{ returning_viewers: 0 }] })
      .mockResolvedValueOnce({ rows: [{ viewer_count: 0, avg_watch_seconds: null }] })
      .mockResolvedValueOnce({ rows: [{ returning_viewers: 0 }] });

    const res = await GET(makeRequest(fullParams()));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.cohort_a.returning_viewer_rate).toBe(0);
    expect(body.cohort_b.returning_viewer_rate).toBe(0);
  });

  it("returns 500 when the database throws", async () => {
    mockSession();
    sqlMock.mockRejectedValueOnce(new Error("db down"));

    const res = await GET(makeRequest(fullParams()));

    expect(res.status).toBe(500);
  });
});
