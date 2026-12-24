/**
 * @jest-environment node
 */
jest.mock("@/lib/auth/verify-session", () => ({
  verifySession: jest.fn(),
}));

import { NextRequest } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { GET, POST } from "../route";
import { resetStore } from "../store";

const verifySessionMock = verifySession as jest.Mock;
const CREATOR_ID = "creator_001";

function makeGet() {
  return new NextRequest("http://localhost/api/routes-f/creator-content-calendar");
}

function makePost(body: unknown) {
  return new NextRequest("http://localhost/api/routes-f/creator-content-calendar", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function mockSession() {
  verifySessionMock.mockResolvedValue({
    ok: true,
    userId: CREATOR_ID,
    wallet: null,
    privyId: "did:privy:abc",
    username: "creator",
    email: "creator@example.com",
  });
}

function mockUnauthenticated() {
  verifySessionMock.mockResolvedValue({
    ok: false,
    response: new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 }),
  });
}

describe("routes-f creator-content-calendar", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetStore();
  });

  describe("GET", () => {
    it("returns 401 for unauthenticated requests", async () => {
      mockUnauthenticated();
      const res = await GET(makeGet());
      expect(res.status).toBe(401);
    });

    it("returns an empty list when the creator has no entries", async () => {
      mockSession();
      const res = await GET(makeGet());
      const body = await res.json();
      expect(res.status).toBe(200);
      expect(body.entries).toEqual([]);
    });

    it("returns the creator's entries ordered by scheduled_for", async () => {
      mockSession();
      await POST(makePost({ title: "Second stream", scheduled_for: "2026-07-02T10:00:00Z" }));
      await POST(makePost({ title: "First stream", scheduled_for: "2026-07-01T10:00:00Z" }));

      const res = await GET(makeGet());
      const body = await res.json();
      expect(body.entries.map((e: { title: string }) => e.title)).toEqual(["First stream", "Second stream"]);
    });
  });

  describe("POST", () => {
    it("returns 401 for unauthenticated requests", async () => {
      mockUnauthenticated();
      const res = await POST(makePost({ title: "x", scheduled_for: "2026-07-01T10:00:00Z" }));
      expect(res.status).toBe(401);
    });

    it("returns 400 for invalid JSON", async () => {
      mockSession();
      const req = new NextRequest("http://localhost/api/routes-f/creator-content-calendar", {
        method: "POST",
        body: "not json",
      });
      const res = await POST(req);
      expect(res.status).toBe(400);
    });

    it("returns 400 for a missing title", async () => {
      mockSession();
      const res = await POST(makePost({ scheduled_for: "2026-07-01T10:00:00Z" }));
      expect(res.status).toBe(400);
    });

    it("returns 400 for an invalid scheduled_for", async () => {
      mockSession();
      const res = await POST(makePost({ title: "x", scheduled_for: "not-a-date" }));
      expect(res.status).toBe(400);
    });

    it("returns 400 for oversized notes", async () => {
      mockSession();
      const res = await POST(
        makePost({ title: "x", scheduled_for: "2026-07-01T10:00:00Z", notes: "a".repeat(2001) })
      );
      expect(res.status).toBe(400);
    });

    it("creates an entry scoped to the authenticated creator", async () => {
      mockSession();
      const res = await POST(
        makePost({ title: "Launch stream", scheduled_for: "2026-07-01T10:00:00Z", notes: "promo" })
      );
      const body = await res.json();

      expect(res.status).toBe(201);
      expect(body.creator_id).toBe(CREATOR_ID);
      expect(body.title).toBe("Launch stream");
      expect(body.notes).toBe("promo");
      expect(body.id).toMatch(/^cal_/);
    });
  });
});
