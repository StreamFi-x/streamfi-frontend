/**
 * @jest-environment node
 */
jest.mock("@vercel/postgres", () => ({ sql: jest.fn() }));

jest.mock("@/lib/auth/verify-session", () => ({
  verifySession: jest.fn(),
}));

jest.mock("../_lib/db", () => ({
  ensureClickEventsSchema: jest.fn().mockResolvedValue(undefined),
}));

import { NextRequest } from "next/server";
import { sql } from "@vercel/postgres";
import { verifySession } from "@/lib/auth/verify-session";
import { GET, POST } from "../route";

const sqlMock = sql as unknown as jest.Mock;
const verifySessionMock = verifySession as jest.Mock;
const CHANNEL_ID = "550e8400-e29b-41d4-a716-446655440000";
const STREAM_ID = "650e8400-e29b-41d4-a716-446655440001";

function makeGetRequest(path: string) {
  return new NextRequest(`http://localhost${path}`);
}

function makePostRequest(body: object) {
  return new NextRequest("http://localhost/api/routes-f/analytics-click-heatmap", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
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

describe("routes-f analytics-click-heatmap", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("GET", () => {
    it("returns 401 for unauthenticated requests", async () => {
      verifySessionMock.mockResolvedValue({
        ok: false,
        response: new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        }),
      });

      const res = await GET(
        makeGetRequest(
          `/api/routes-f/analytics-click-heatmap?channel=${CHANNEL_ID}`
        )
      );

      expect(res.status).toBe(401);
    });

    it("returns 400 when channel is missing or not a UUID", async () => {
      mockSession();

      const res = await GET(
        makeGetRequest(
          "/api/routes-f/analytics-click-heatmap?channel=not-a-uuid"
        )
      );

      expect(res.status).toBe(400);
    });

    it("returns 400 when days or grid dimensions are out of range", async () => {
      mockSession();

      const daysRes = await GET(
        makeGetRequest(
          `/api/routes-f/analytics-click-heatmap?channel=${CHANNEL_ID}&days=999`
        )
      );
      expect(daysRes.status).toBe(400);

      const gridRes = await GET(
        makeGetRequest(
          `/api/routes-f/analytics-click-heatmap?channel=${CHANNEL_ID}&grid_width=0`
        )
      );
      expect(gridRes.status).toBe(400);
    });

    it("returns 404 when the channel does not exist", async () => {
      mockSession();
      sqlMock.mockResolvedValueOnce({ rows: [] });

      const res = await GET(
        makeGetRequest(
          `/api/routes-f/analytics-click-heatmap?channel=${CHANNEL_ID}`
        )
      );

      expect(res.status).toBe(404);
    });

    it("returns 403 when requesting another channel's click heatmap", async () => {
      mockSession({ userId: "different-user-id" });
      sqlMock.mockResolvedValueOnce({ rows: [{ id: CHANNEL_ID }] });

      const res = await GET(
        makeGetRequest(
          `/api/routes-f/analytics-click-heatmap?channel=${CHANNEL_ID}`
        )
      );

      expect(res.status).toBe(403);
    });

    it("returns click cells, totals, and peak for the channel owner", async () => {
      mockSession();
      sqlMock
        .mockResolvedValueOnce({ rows: [{ id: CHANNEL_ID }] })
        .mockResolvedValueOnce({
          rows: [
            { x: "3", y: "4", clicks: "5" },
            { x: "1", y: "2", clicks: "2" },
          ],
        });

      const res = await GET(
        makeGetRequest(
          `/api/routes-f/analytics-click-heatmap?channel=${CHANNEL_ID}&days=7&stream_id=${STREAM_ID}&grid_width=12&grid_height=8`
        )
      );
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body).toEqual({
        channel: CHANNEL_ID,
        stream_id: STREAM_ID,
        range_days: 7,
        grid_width: 12,
        grid_height: 8,
        total_clicks: 7,
        cells: [
          { x: 3, y: 4, clicks: 5 },
          { x: 1, y: 2, clicks: 2 },
        ],
        peak: { x: 3, y: 4, clicks: 5 },
      });
    });

    it("returns an empty heatmap with a null peak when there are no clicks", async () => {
      mockSession();
      sqlMock
        .mockResolvedValueOnce({ rows: [{ id: CHANNEL_ID }] })
        .mockResolvedValueOnce({ rows: [] });

      const res = await GET(
        makeGetRequest(
          `/api/routes-f/analytics-click-heatmap?channel=${CHANNEL_ID}`
        )
      );
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body.cells).toEqual([]);
      expect(body.total_clicks).toBe(0);
      expect(body.peak).toBeNull();
      expect(body.range_days).toBe(30);
    });

    it("returns 500 when the database throws", async () => {
      mockSession();
      sqlMock.mockRejectedValueOnce(new Error("db down"));

      const res = await GET(
        makeGetRequest(
          `/api/routes-f/analytics-click-heatmap?channel=${CHANNEL_ID}`
        )
      );

      expect(res.status).toBe(500);
    });
  });

  describe("POST", () => {
    it("returns 401 for unauthenticated requests", async () => {
      verifySessionMock.mockResolvedValue({
        ok: false,
        response: new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        }),
      });

      const res = await POST(
        makePostRequest({ channel: CHANNEL_ID, x: 0.25, y: 0.5 })
      );

      expect(res.status).toBe(401);
    });

    it("returns 400 when coordinates are outside 0..1", async () => {
      mockSession();

      const res = await POST(
        makePostRequest({ channel: CHANNEL_ID, x: 1.2, y: 0.5 })
      );

      expect(res.status).toBe(400);
    });

    it("returns 404 when the channel does not exist", async () => {
      mockSession();
      sqlMock.mockResolvedValueOnce({ rows: [] });

      const res = await POST(
        makePostRequest({ channel: CHANNEL_ID, x: 0.25, y: 0.5 })
      );

      expect(res.status).toBe(404);
    });

    it("returns 404 when the stream does not belong to the channel", async () => {
      mockSession();
      sqlMock
        .mockResolvedValueOnce({ rows: [{ id: CHANNEL_ID }] })
        .mockResolvedValueOnce({ rows: [] });

      const res = await POST(
        makePostRequest({
          channel: CHANNEL_ID,
          stream_id: STREAM_ID,
          x: 0.25,
          y: 0.5,
        })
      );

      expect(res.status).toBe(404);
    });

    it("records a click event and returns 201", async () => {
      mockSession();
      sqlMock
        .mockResolvedValueOnce({ rows: [{ id: CHANNEL_ID }] })
        .mockResolvedValueOnce({ rows: [{ id: STREAM_ID }] })
        .mockResolvedValueOnce({
          rows: [
            {
              id: "click-1",
              channel_id: CHANNEL_ID,
              stream_id: STREAM_ID,
              x: 0.25,
              y: 0.5,
              clicked_at: "2026-12-23T00:00:00.000Z",
            },
          ],
        });

      const res = await POST(
        makePostRequest({
          channel: CHANNEL_ID,
          stream_id: STREAM_ID,
          x: 0.25,
          y: 0.5,
        })
      );
      const body = await res.json();

      expect(res.status).toBe(201);
      expect(body).toMatchObject({
        id: "click-1",
        channel_id: CHANNEL_ID,
        stream_id: STREAM_ID,
        x: 0.25,
        y: 0.5,
      });
    });
  });
});
