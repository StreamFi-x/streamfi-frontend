import { NextRequest, NextResponse } from "next/server";
import { GET, POST } from "../route";
import { verifySession } from "@/lib/auth/verify-session";
import { _resetStore } from "../store";

jest.mock("@/lib/auth/verify-session");

const mockedVerifySession = verifySession as jest.Mock;

function mockAuthed(userId: string) {
  mockedVerifySession.mockResolvedValue({ ok: true, userId, wallet: null, privyId: null });
}

function mockUnauthed() {
  mockedVerifySession.mockResolvedValue({
    ok: false,
    response: NextResponse.json({ error: "unauthorized" }, { status: 401 }),
  });
}

function postReq(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/routes-f/stream-lowlight-reel-remove", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

function getReq(qs: string): NextRequest {
  return new NextRequest(`http://localhost/api/routes-f/stream-lowlight-reel-remove${qs}`);
}

describe("stream-lowlight-reel-remove", () => {
  beforeEach(() => {
    _resetStore();
    jest.clearAllMocks();
  });

  describe("GET", () => {
    it("400s with no creator_id", async () => {
      const res = await GET(getReq(""));
      expect(res.status).toBe(400);
    });

    it("404s for an unknown creator", async () => {
      const res = await GET(getReq("?creator_id=nobody"));
      expect(res.status).toBe(404);
    });

    it("returns the full reel when nothing has been removed", async () => {
      const res = await GET(getReq("?creator_id=creator-101"));
      const body = await res.json();
      expect(res.status).toBe(200);
      expect(body.lowlights.length).toBeGreaterThan(0);
    });

    it("excludes a removed lowlight", async () => {
      mockAuthed("creator-101");
      const first = await GET(getReq("?creator_id=creator-101"));
      const firstBody = await first.json();
      const target = firstBody.lowlights[0].start_seconds;

      await POST(postReq({ creator_id: "creator-101", start_seconds: target }));

      const after = await GET(getReq("?creator_id=creator-101"));
      const afterBody = await after.json();
      expect(
        afterBody.lowlights.some((l: { start_seconds: number }) => l.start_seconds === target)
      ).toBe(false);
    });
  });

  describe("POST", () => {
    it("401s when not authenticated", async () => {
      mockUnauthed();
      const res = await POST(postReq({ creator_id: "creator-101", start_seconds: 60 }));
      expect(res.status).toBe(401);
    });

    it("400s on invalid JSON", async () => {
      mockAuthed("creator-101");
      const req = new NextRequest("http://localhost/api/routes-f/stream-lowlight-reel-remove", {
        method: "POST",
        body: "not json",
      });
      const res = await POST(req);
      expect(res.status).toBe(400);
    });

    it("400s when creator_id is missing", async () => {
      mockAuthed("creator-101");
      const res = await POST(postReq({ start_seconds: 60 }));
      expect(res.status).toBe(400);
    });

    it("400s when start_seconds is not a number", async () => {
      mockAuthed("creator-101");
      const res = await POST(postReq({ creator_id: "creator-101", start_seconds: "soon" }));
      expect(res.status).toBe(400);
    });

    it("403s when the caller is not the creator", async () => {
      mockAuthed("someone-else");
      const res = await POST(postReq({ creator_id: "creator-101", start_seconds: 60 }));
      expect(res.status).toBe(403);
    });

    it("404s for an unknown creator", async () => {
      mockAuthed("nobody");
      const res = await POST(postReq({ creator_id: "nobody", start_seconds: 60 }));
      expect(res.status).toBe(404);
    });

    it("404s when start_seconds doesn't match an actual lowlight", async () => {
      mockAuthed("creator-101");
      const res = await POST(postReq({ creator_id: "creator-101", start_seconds: 999999 }));
      expect(res.status).toBe(404);
    });

    it("removes a valid lowlight and returns the updated reel", async () => {
      mockAuthed("creator-101");
      const reel = await GET(getReq("?creator_id=creator-101"));
      const reelBody = await reel.json();
      const target = reelBody.lowlights[0].start_seconds;

      const res = await POST(postReq({ creator_id: "creator-101", start_seconds: target }));
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body.removed.start_seconds).toBe(target);
      expect(
        body.lowlights.some((l: { start_seconds: number }) => l.start_seconds === target)
      ).toBe(false);
    });

    it("is idempotent: removing the same entry twice succeeds both times", async () => {
      mockAuthed("creator-101");
      const reel = await GET(getReq("?creator_id=creator-101"));
      const reelBody = await reel.json();
      const target = reelBody.lowlights[0].start_seconds;

      await POST(postReq({ creator_id: "creator-101", start_seconds: target }));
      const res = await POST(postReq({ creator_id: "creator-101", start_seconds: target }));
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(
        body.lowlights.some((l: { start_seconds: number }) => l.start_seconds === target)
      ).toBe(false);
    });
  });
});
