import { NextRequest, NextResponse } from "next/server";
import { GET, POST } from "../route";
import { verifySession } from "@/lib/auth/verify-session";
import { addSubmission, clearAllSubmissions } from "../../stream-fan-art-submission/store";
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
  return new NextRequest("http://localhost/api/routes-f/stream-fan-art-submission-approve", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

function getReq(qs: string): NextRequest {
  return new NextRequest(`http://localhost/api/routes-f/stream-fan-art-submission-approve${qs}`);
}

describe("stream-fan-art-submission-approve", () => {
  beforeEach(() => {
    clearAllSubmissions();
    _resetStore();
    jest.clearAllMocks();
  });

  describe("GET", () => {
    it("401s when not authenticated", async () => {
      mockUnauthed();
      const res = await GET(getReq("?stream_id=s1&creator_id=creator-1"));
      expect(res.status).toBe(401);
    });

    it("400s with no stream_id", async () => {
      mockAuthed("creator-1");
      const res = await GET(getReq("?creator_id=creator-1"));
      expect(res.status).toBe(400);
    });

    it("400s with no creator_id", async () => {
      mockAuthed("creator-1");
      const res = await GET(getReq("?stream_id=s1"));
      expect(res.status).toBe(400);
    });

    it("403s when the caller is not the named creator", async () => {
      mockAuthed("someone-else");
      const res = await GET(getReq("?stream_id=s1&creator_id=creator-1"));
      expect(res.status).toBe(403);
    });

    it("lists submissions defaulting to pending status", async () => {
      addSubmission({
        stream_id: "s1",
        submitter_id: "viewer-1",
        image_url: "https://example.com/a.png",
        caption: null,
      });
      mockAuthed("creator-1");
      const res = await GET(getReq("?stream_id=s1&creator_id=creator-1"));
      const body = await res.json();
      expect(res.status).toBe(200);
      expect(body.submissions).toHaveLength(1);
      expect(body.submissions[0].status).toBe("pending");
    });

    it("reflects a submission's approved status after approval", async () => {
      const sub = addSubmission({
        stream_id: "s1",
        submitter_id: "viewer-1",
        image_url: "https://example.com/a.png",
        caption: null,
      });
      mockAuthed("creator-1");
      await POST(
        postReq({
          creator_id: "creator-1",
          stream_id: "s1",
          submission_id: sub.id,
          status: "approved",
        })
      );
      const res = await GET(getReq("?stream_id=s1&creator_id=creator-1"));
      const body = await res.json();
      expect(body.submissions[0].status).toBe("approved");
    });
  });

  describe("POST", () => {
    it("401s when not authenticated", async () => {
      mockUnauthed();
      const res = await POST(
        postReq({ creator_id: "c", stream_id: "s1", submission_id: "x", status: "approved" })
      );
      expect(res.status).toBe(401);
    });

    it("400s on invalid JSON", async () => {
      mockAuthed("creator-1");
      const req = new NextRequest("http://localhost/api/routes-f/stream-fan-art-submission-approve", {
        method: "POST",
        body: "not json",
      });
      const res = await POST(req);
      expect(res.status).toBe(400);
    });

    it.each(["creator_id", "stream_id", "submission_id"])("400s when %s is missing", async (field) => {
      mockAuthed("creator-1");
      const body: Record<string, string> = {
        creator_id: "creator-1",
        stream_id: "s1",
        submission_id: "sub-1",
        status: "approved",
      };
      delete body[field];
      const res = await POST(postReq(body));
      expect(res.status).toBe(400);
    });

    it("400s on an invalid status value", async () => {
      mockAuthed("creator-1");
      const res = await POST(
        postReq({ creator_id: "creator-1", stream_id: "s1", submission_id: "sub-1", status: "maybe" })
      );
      expect(res.status).toBe(400);
    });

    it("403s when the caller is not the named creator", async () => {
      mockAuthed("someone-else");
      const res = await POST(
        postReq({ creator_id: "creator-1", stream_id: "s1", submission_id: "sub-1", status: "approved" })
      );
      expect(res.status).toBe(403);
    });

    it("404s for a submission that doesn't exist", async () => {
      mockAuthed("creator-1");
      const res = await POST(
        postReq({ creator_id: "creator-1", stream_id: "s1", submission_id: "missing", status: "approved" })
      );
      expect(res.status).toBe(404);
    });

    it("approves a pending submission", async () => {
      const sub = addSubmission({
        stream_id: "s1",
        submitter_id: "viewer-1",
        image_url: "https://example.com/a.png",
        caption: "nice",
      });
      mockAuthed("creator-1");
      const res = await POST(
        postReq({ creator_id: "creator-1", stream_id: "s1", submission_id: sub.id, status: "approved" })
      );
      const body = await res.json();
      expect(res.status).toBe(200);
      expect(body.status).toBe("approved");
      expect(body.id).toBe(sub.id);
    });

    it("rejects a pending submission", async () => {
      const sub = addSubmission({
        stream_id: "s1",
        submitter_id: "viewer-1",
        image_url: "https://example.com/a.png",
        caption: null,
      });
      mockAuthed("creator-1");
      const res = await POST(
        postReq({ creator_id: "creator-1", stream_id: "s1", submission_id: sub.id, status: "rejected" })
      );
      const body = await res.json();
      expect(res.status).toBe(200);
      expect(body.status).toBe("rejected");
    });

    it("allows re-deciding an already-approved submission", async () => {
      const sub = addSubmission({
        stream_id: "s1",
        submitter_id: "viewer-1",
        image_url: "https://example.com/a.png",
        caption: null,
      });
      mockAuthed("creator-1");
      await POST(
        postReq({ creator_id: "creator-1", stream_id: "s1", submission_id: sub.id, status: "approved" })
      );
      const res = await POST(
        postReq({ creator_id: "creator-1", stream_id: "s1", submission_id: sub.id, status: "rejected" })
      );
      const body = await res.json();
      expect(res.status).toBe(200);
      expect(body.status).toBe("rejected");
    });
  });
});
