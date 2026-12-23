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

function makeRequest(path: string) {
  return new NextRequest(`http://localhost${path}`);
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

describe("routes-f analytics-geo-heatmap-export", () => {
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

    const res = await GET(
      makeRequest(`/api/routes-f/analytics-geo-heatmap-export?channel=${CHANNEL_ID}`)
    );

    expect(res.status).toBe(401);
  });

  it("returns 400 when channel is missing or not a UUID", async () => {
    mockSession();

    const res = await GET(
      makeRequest("/api/routes-f/analytics-geo-heatmap-export?channel=not-a-uuid")
    );

    expect(res.status).toBe(400);
  });

  it("returns 400 when days is out of range", async () => {
    mockSession();

    const res = await GET(
      makeRequest(
        `/api/routes-f/analytics-geo-heatmap-export?channel=${CHANNEL_ID}&days=9999`
      )
    );

    expect(res.status).toBe(400);
  });

  it("returns 404 when the channel does not exist", async () => {
    mockSession();
    sqlMock.mockResolvedValueOnce({ rows: [] });

    const res = await GET(
      makeRequest(`/api/routes-f/analytics-geo-heatmap-export?channel=${CHANNEL_ID}`)
    );

    expect(res.status).toBe(404);
  });

  it("returns 403 when exporting another channel's heatmap", async () => {
    mockSession({ userId: "different-user-id" });
    sqlMock.mockResolvedValueOnce({ rows: [{ id: CHANNEL_ID }] });

    const res = await GET(
      makeRequest(`/api/routes-f/analytics-geo-heatmap-export?channel=${CHANNEL_ID}`)
    );

    expect(res.status).toBe(403);
  });

  it("returns a CSV with country, viewer_count and intensity, sorted descending", async () => {
    mockSession();
    sqlMock
      .mockResolvedValueOnce({ rows: [{ id: CHANNEL_ID }] })
      .mockResolvedValueOnce({
        rows: [
          { country: "US", viewer_count: 120 },
          { country: "NG", viewer_count: 60 },
          { country: null, viewer_count: 12 },
        ],
      });

    const res = await GET(
      makeRequest(`/api/routes-f/analytics-geo-heatmap-export?channel=${CHANNEL_ID}&days=7`)
    );
    const text = await res.text();
    const lines = text.trim().split("\n");

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/csv");
    expect(res.headers.get("Content-Disposition")).toContain(
      `geo-heatmap-${CHANNEL_ID}.csv`
    );
    expect(lines[0]).toBe("country,viewer_count,intensity");
    expect(lines[1]).toBe("US,120,100");
    expect(lines[2]).toBe("NG,60,50");
    expect(lines[3]).toBe("unknown,12,10");
  });

  it("returns a header-only CSV when there are no viewers", async () => {
    mockSession();
    sqlMock
      .mockResolvedValueOnce({ rows: [{ id: CHANNEL_ID }] })
      .mockResolvedValueOnce({ rows: [] });

    const res = await GET(
      makeRequest(`/api/routes-f/analytics-geo-heatmap-export?channel=${CHANNEL_ID}`)
    );
    const text = await res.text();

    expect(res.status).toBe(200);
    expect(text.trim()).toBe("country,viewer_count,intensity");
  });

  it("returns 500 when the database throws", async () => {
    mockSession();
    sqlMock.mockRejectedValueOnce(new Error("db down"));

    const res = await GET(
      makeRequest(`/api/routes-f/analytics-geo-heatmap-export?channel=${CHANNEL_ID}`)
    );

    expect(res.status).toBe(500);
  });
});
