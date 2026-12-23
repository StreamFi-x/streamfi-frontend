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
import { GET, POST } from "../route";

const sqlMock = sql as unknown as jest.Mock;
const verifySessionMock = verifySession as jest.Mock;

const USER_ID = "550e8400-e29b-41d4-a716-446655440000";
const NOTIFICATION_ID = "6ba7b810-9dad-11d1-80b4-00c04fd430c8";

function makeGet(params: Record<string, string> = {}) {
  const url = new URL(
    "http://localhost/api/routes-f/notification-read-receipt"
  );
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  return new NextRequest(url.toString(), { method: "GET" });
}

function makePost(body: unknown) {
  return new NextRequest(
    "http://localhost/api/routes-f/notification-read-receipt",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}

function mockSession() {
  verifySessionMock.mockResolvedValue({
    ok: true,
    userId: USER_ID,
    wallet: null,
    privyId: "did:privy:abc",
    username: "viewer",
    email: "viewer@example.com",
  });
}

function mockUnauthorized() {
  verifySessionMock.mockResolvedValue({
    ok: false,
    response: new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    }),
  });
}

describe("routes-f notification-read-receipt", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("GET", () => {
    it("returns 401 for unauthenticated requests", async () => {
      mockUnauthorized();

      const res = await GET(makeGet());

      expect(res.status).toBe(401);
    });

    it("returns 400 for an invalid notification_id", async () => {
      mockSession();

      const res = await GET(makeGet({ notification_id: "not-a-uuid" }));

      expect(res.status).toBe(400);
      expect(sqlMock).not.toHaveBeenCalled();
    });

    it("returns the read state for an owned notification", async () => {
      mockSession();
      sqlMock.mockResolvedValueOnce({
        rows: [{ id: NOTIFICATION_ID, is_read: true }],
      });

      const res = await GET(makeGet({ notification_id: NOTIFICATION_ID }));
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body).toEqual({ notification_id: NOTIFICATION_ID, read: true });
    });

    it("returns 404 when the notification belongs to another user or does not exist", async () => {
      mockSession();
      sqlMock.mockResolvedValueOnce({ rows: [] });

      const res = await GET(makeGet({ notification_id: NOTIFICATION_ID }));

      expect(res.status).toBe(404);
    });

    it("returns unread and total counts when no notification_id is provided", async () => {
      mockSession();
      sqlMock.mockResolvedValueOnce({
        rows: [{ total_count: 5, unread_count: 2 }],
      });

      const res = await GET(makeGet());
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body).toEqual({ total_count: 5, unread_count: 2 });
    });

    it("returns 500 when the database throws", async () => {
      mockSession();
      sqlMock.mockRejectedValueOnce(new Error("db down"));

      const res = await GET(makeGet());

      expect(res.status).toBe(500);
    });
  });

  describe("POST", () => {
    it("returns 401 for unauthenticated requests", async () => {
      mockUnauthorized();

      const res = await POST(
        makePost({ notification_ids: [NOTIFICATION_ID] })
      );

      expect(res.status).toBe(401);
      expect(sqlMock).not.toHaveBeenCalled();
    });

    it("returns 400 when neither notification_ids nor all is provided", async () => {
      mockSession();

      const res = await POST(makePost({}));

      expect(res.status).toBe(400);
      expect(sqlMock).not.toHaveBeenCalled();
    });

    it("returns 400 for an empty notification_ids array", async () => {
      mockSession();

      const res = await POST(makePost({ notification_ids: [] }));

      expect(res.status).toBe(400);
      expect(sqlMock).not.toHaveBeenCalled();
    });

    it("returns 400 for invalid notification UUIDs", async () => {
      mockSession();

      const res = await POST(makePost({ notification_ids: ["nope"] }));

      expect(res.status).toBe(400);
      expect(sqlMock).not.toHaveBeenCalled();
    });

    it("returns 400 for malformed JSON", async () => {
      mockSession();

      const res = await POST(
        new NextRequest(
          "http://localhost/api/routes-f/notification-read-receipt",
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: "{not-json",
          }
        )
      );

      expect(res.status).toBe(400);
      expect(sqlMock).not.toHaveBeenCalled();
    });

    it("returns 400 when more than 100 notification IDs are supplied", async () => {
      mockSession();
      const tooManyIds = Array.from({ length: 101 }, () => NOTIFICATION_ID);

      const res = await POST(makePost({ notification_ids: tooManyIds }));

      expect(res.status).toBe(400);
      expect(sqlMock).not.toHaveBeenCalled();
    });

    it("marks specific notifications as read and returns counts", async () => {
      mockSession();
      sqlMock
        .mockResolvedValueOnce({
          rows: [{ id: NOTIFICATION_ID }],
          rowCount: 1,
        })
        .mockResolvedValueOnce({
          rows: [{ unread_count: 1 }],
        });

      const res = await POST(
        makePost({ notification_ids: [NOTIFICATION_ID] })
      );
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body).toEqual({ updated_count: 1, unread_count: 1 });
      expect(sqlMock).toHaveBeenCalledTimes(2);
    });

    it("marks all unread notifications as read when all=true", async () => {
      mockSession();
      sqlMock
        .mockResolvedValueOnce({
          rows: [{ id: NOTIFICATION_ID }, { id: NOTIFICATION_ID }],
          rowCount: 2,
        })
        .mockResolvedValueOnce({
          rows: [{ unread_count: 0 }],
        });

      const res = await POST(makePost({ all: true }));
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body).toEqual({ updated_count: 2, unread_count: 0 });
    });

    it("scopes updates to the authenticated user and is idempotent", async () => {
      mockSession();
      sqlMock
        .mockResolvedValueOnce({ rows: [], rowCount: 0 })
        .mockResolvedValueOnce({ rows: [{ unread_count: 3 }] });

      const res = await POST(
        makePost({ notification_ids: [NOTIFICATION_ID] })
      );
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body).toEqual({ updated_count: 0, unread_count: 3 });

      const updateCall = sqlMock.mock.calls[0];
      const query = (updateCall[0] as TemplateStringsArray).join(" ");
      expect(query).toContain("user_id =");
      expect(updateCall).toContain(USER_ID);
      expect(updateCall).toContainEqual([NOTIFICATION_ID]);
    });

    it("returns 500 when the database throws", async () => {
      mockSession();
      sqlMock.mockRejectedValueOnce(new Error("db down"));

      const res = await POST(
        makePost({ notification_ids: [NOTIFICATION_ID] })
      );

      expect(res.status).toBe(500);
    });
  });
});
