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
  return new NextRequest("http://localhost/api/routes-f/moderation-ban-reason-template");
}

function makePost(body: unknown) {
  return new NextRequest("http://localhost/api/routes-f/moderation-ban-reason-template", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function mockSession(userId = CREATOR_ID) {
  verifySessionMock.mockResolvedValue({
    ok: true,
    userId,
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

describe("routes-f moderation-ban-reason-template", () => {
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

    it("returns the creator's seeded templates", async () => {
      mockSession();
      const res = await GET(makeGet());
      const body = await res.json();
      expect(res.status).toBe(200);
      expect(body.templates).toHaveLength(1);
      expect(body.templates[0].label).toBe("Spam");
    });

    it("returns an empty list for a creator with no templates", async () => {
      mockSession("creator_other");
      const res = await GET(makeGet());
      const body = await res.json();
      expect(body.templates).toEqual([]);
    });
  });

  describe("POST", () => {
    it("returns 401 for unauthenticated requests", async () => {
      mockUnauthenticated();
      const res = await POST(makePost({ creator_id: CREATOR_ID, label: "x", message: "y" }));
      expect(res.status).toBe(401);
    });

    it("returns 403 when creator_id does not match the session", async () => {
      mockSession();
      const res = await POST(makePost({ creator_id: "someone_else", label: "x", message: "y" }));
      expect(res.status).toBe(403);
    });

    it("returns 400 for a missing label", async () => {
      mockSession();
      const res = await POST(makePost({ creator_id: CREATOR_ID, message: "y" }));
      expect(res.status).toBe(400);
    });

    it("returns 400 for a missing message", async () => {
      mockSession();
      const res = await POST(makePost({ creator_id: CREATOR_ID, label: "x" }));
      expect(res.status).toBe(400);
    });

    it("returns 400 for an oversized label", async () => {
      mockSession();
      const res = await POST(
        makePost({ creator_id: CREATOR_ID, label: "a".repeat(61), message: "y" })
      );
      expect(res.status).toBe(400);
    });

    it("creates a template scoped to the authenticated creator", async () => {
      mockSession();
      const res = await POST(
        makePost({ creator_id: CREATOR_ID, label: "Harassment", message: "Banned for harassment." })
      );
      const body = await res.json();

      expect(res.status).toBe(201);
      expect(body.creator_id).toBe(CREATOR_ID);
      expect(body.label).toBe("Harassment");

      const listRes = await GET(makeGet());
      const listBody = await listRes.json();
      expect(listBody.templates).toHaveLength(2);
    });
  });
});
