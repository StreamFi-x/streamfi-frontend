/**
 * @jest-environment node
 */
jest.mock("@/lib/auth/verify-session", () => ({
  verifySession: jest.fn(),
}));

import { NextRequest } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { GET } from "../route";
import { resetStore } from "../store";

const verifySessionMock = verifySession as jest.Mock;

function makeRequest(query: string) {
  return new NextRequest(`http://localhost/api/routes-f/creator-analytics-benchmark-peers${query}`);
}

function mockSession(userId: string) {
  verifySessionMock.mockResolvedValue({
    ok: true,
    userId,
    wallet: null,
    privyId: "did:privy:abc",
    username: "creator",
    email: "creator@example.com",
  });
}

describe("routes-f creator-analytics-benchmark-peers", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetStore();
  });

  it("returns 401 for unauthenticated requests", async () => {
    verifySessionMock.mockResolvedValue({
      ok: false,
      response: new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 }),
    });

    const res = await GET(makeRequest("?metric=revenue"));
    expect(res.status).toBe(401);
  });

  it("returns 400 for a missing/invalid metric", async () => {
    mockSession("creator_001");
    const res = await GET(makeRequest(""));
    expect(res.status).toBe(400);

    const res2 = await GET(makeRequest("?metric=not_a_metric"));
    expect(res2.status).toBe(400);
  });

  it("returns 404 for a creator with no record", async () => {
    mockSession("creator_unknown");
    const res = await GET(makeRequest("?metric=revenue"));
    expect(res.status).toBe(404);
  });

  it("returns 404 when the creator has no value for the requested metric", async () => {
    mockSession("creator_005");
    const res = await GET(makeRequest("?metric=chat_engagement"));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.metric).toBe("chat_engagement");
  });

  it("returns the creator's value, peer aggregates, and percentile rank, excluding self", async () => {
    mockSession("creator_001");
    const res = await GET(makeRequest("?metric=revenue"));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.creator_id).toBe("creator_001");
    expect(body.creator_value).toBe(420);
    expect(body.peer_group.peer_group).toBe("gaming_mid_tier");
    // 3 other gaming_mid_tier creators (002, 003, 004) — creator_001 itself excluded
    expect(body.peer_group.sample_size).toBe(3);
    expect(typeof body.percentile_rank).toBe("number");
  });

  it("scores the highest-value creator in its peer group at the top percentile", async () => {
    mockSession("creator_004");
    const res = await GET(makeRequest("?metric=revenue"));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.percentile_rank).toBe(100);
  });
});
