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
  return new NextRequest("http://localhost/api/routes-f/viewer-achievement-unlock", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

function getReq(qs: string): NextRequest {
  return new NextRequest(`http://localhost/api/routes-f/viewer-achievement-unlock${qs}`);
}

describe("viewer-achievement-unlock", () => {
  beforeEach(() => {
    _resetStore();
    jest.clearAllMocks();
  });

  describe("GET", () => {
    it("401s when not authenticated", async () => {
      mockUnauthed();
      const res = await GET(getReq("?viewer_id=viewer-1"));
      expect(res.status).toBe(401);
    });

    it("400s with no viewer_id", async () => {
      mockAuthed("viewer-1");
      const res = await GET(getReq(""));
      expect(res.status).toBe(400);
    });

    it("403s when the caller is not the named viewer", async () => {
      mockAuthed("someone-else");
      const res = await GET(getReq("?viewer_id=viewer-1"));
      expect(res.status).toBe(403);
    });

    it("returns an empty list for a viewer with no unlocks", async () => {
      mockAuthed("viewer-1");
      const res = await GET(getReq("?viewer_id=viewer-1"));
      const body = await res.json();
      expect(res.status).toBe(200);
      expect(body.unlocked).toEqual([]);
    });
  });

  describe("POST", () => {
    it("401s when not authenticated", async () => {
      mockUnauthed();
      const res = await POST(postReq({ viewer_id: "viewer-1", achievement_id: "first-message" }));
      expect(res.status).toBe(401);
    });

    it("400s on invalid JSON", async () => {
      mockAuthed("viewer-1");
      const req = new NextRequest("http://localhost/api/routes-f/viewer-achievement-unlock", {
        method: "POST",
        body: "not json",
      });
      const res = await POST(req);
      expect(res.status).toBe(400);
    });

    it("400s when viewer_id is missing", async () => {
      mockAuthed("viewer-1");
      const res = await POST(postReq({ achievement_id: "first-message" }));
      expect(res.status).toBe(400);
    });

    it("400s when achievement_id is missing", async () => {
      mockAuthed("viewer-1");
      const res = await POST(postReq({ viewer_id: "viewer-1" }));
      expect(res.status).toBe(400);
    });

    it("403s when the caller is not the named viewer", async () => {
      mockAuthed("someone-else");
      const res = await POST(postReq({ viewer_id: "viewer-1", achievement_id: "first-message" }));
      expect(res.status).toBe(403);
    });

    it("404s for an unknown achievement_id", async () => {
      mockAuthed("viewer-1");
      const res = await POST(postReq({ viewer_id: "viewer-1", achievement_id: "not-real" }));
      expect(res.status).toBe(404);
    });

    it("unlocks a valid achievement with 201", async () => {
      mockAuthed("viewer-1");
      const res = await POST(postReq({ viewer_id: "viewer-1", achievement_id: "first-message" }));
      const body = await res.json();
      expect(res.status).toBe(201);
      expect(body.achievement_id).toBe("first-message");
      expect(typeof body.unlocked_at).toBe("string");
    });

    it("is idempotent: unlocking the same achievement twice returns 200 the second time", async () => {
      mockAuthed("viewer-1");
      await POST(postReq({ viewer_id: "viewer-1", achievement_id: "first-message" }));
      const res = await POST(postReq({ viewer_id: "viewer-1", achievement_id: "first-message" }));
      const body = await res.json();
      expect(res.status).toBe(200);
      expect(body.achievement_id).toBe("first-message");
    });

    it("does not duplicate an unlock entry on repeat unlocks", async () => {
      mockAuthed("viewer-1");
      await POST(postReq({ viewer_id: "viewer-1", achievement_id: "first-message" }));
      await POST(postReq({ viewer_id: "viewer-1", achievement_id: "first-message" }));
      const res = await GET(getReq("?viewer_id=viewer-1"));
      const body = await res.json();
      expect(body.unlocked).toHaveLength(1);
    });

    it("tracks multiple distinct unlocks for the same viewer", async () => {
      mockAuthed("viewer-1");
      await POST(postReq({ viewer_id: "viewer-1", achievement_id: "first-message" }));
      await POST(postReq({ viewer_id: "viewer-1", achievement_id: "first-tip" }));
      const res = await GET(getReq("?viewer_id=viewer-1"));
      const body = await res.json();
      expect(body.unlocked).toHaveLength(2);
    });
  });
});
