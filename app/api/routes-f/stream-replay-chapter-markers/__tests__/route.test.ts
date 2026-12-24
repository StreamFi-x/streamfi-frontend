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
const CREATOR_ID = "creator_1";
const STREAM_ID = "stream_1";

function makeGet(query: string) {
  return new NextRequest(`http://localhost/api/routes-f/stream-replay-chapter-markers${query}`);
}

function makePost(body: unknown) {
  return new NextRequest("http://localhost/api/routes-f/stream-replay-chapter-markers", {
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

describe("routes-f stream-replay-chapter-markers", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetStore();
  });

  describe("GET", () => {
    it("returns 400 when stream_id is missing", async () => {
      const res = await GET(makeGet(""));
      expect(res.status).toBe(400);
    });

    it("returns an empty list for a stream with no markers, without requiring auth", async () => {
      const res = await GET(makeGet(`?stream_id=${STREAM_ID}`));
      const body = await res.json();
      expect(res.status).toBe(200);
      expect(body.markers).toEqual([]);
    });
  });

  describe("POST", () => {
    it("returns 401 for unauthenticated requests", async () => {
      mockUnauthenticated();
      const res = await POST(makePost({ stream_id: STREAM_ID, label: "Intro", offset_seconds: 0 }));
      expect(res.status).toBe(401);
    });

    it("returns 400 for a missing label", async () => {
      mockSession();
      const res = await POST(makePost({ stream_id: STREAM_ID, offset_seconds: 0 }));
      expect(res.status).toBe(400);
    });

    it("returns 400 for a negative offset_seconds", async () => {
      mockSession();
      const res = await POST(makePost({ stream_id: STREAM_ID, label: "Intro", offset_seconds: -5 }));
      expect(res.status).toBe(400);
    });

    it("creates the first marker, establishing stream ownership", async () => {
      mockSession(CREATOR_ID);
      const res = await POST(makePost({ stream_id: STREAM_ID, label: "Intro", offset_seconds: 0 }));
      const body = await res.json();

      expect(res.status).toBe(201);
      expect(body.creator_id).toBe(CREATOR_ID);
      expect(body.label).toBe("Intro");
    });

    it("rejects a marker from a different user once ownership is established", async () => {
      mockSession(CREATOR_ID);
      await POST(makePost({ stream_id: STREAM_ID, label: "Intro", offset_seconds: 0 }));

      mockSession("someone_else");
      const res = await POST(makePost({ stream_id: STREAM_ID, label: "Hijack", offset_seconds: 10 }));
      expect(res.status).toBe(403);
    });

    it("lists markers ordered by offset_seconds ascending", async () => {
      mockSession(CREATOR_ID);
      await POST(makePost({ stream_id: STREAM_ID, label: "Boss fight", offset_seconds: 600 }));
      await POST(makePost({ stream_id: STREAM_ID, label: "Intro", offset_seconds: 0 }));

      const res = await GET(makeGet(`?stream_id=${STREAM_ID}`));
      const body = await res.json();
      expect(body.markers.map((m: { label: string }) => m.label)).toEqual(["Intro", "Boss fight"]);
    });
  });
});
