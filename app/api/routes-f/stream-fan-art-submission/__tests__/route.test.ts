/**
 * @jest-environment node
 */
jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));

import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { GET, POST } from "../route";
import { clearAllSubmissions, addSubmission, MAX_SUBMISSIONS_PER_STREAM } from "../store";

const mockVerifySession = verifySession as jest.Mock;

function postReq(body: unknown) {
  return new NextRequest("http://localhost/api/routes-f/stream-fan-art-submission", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

function getReq(query: string) {
  return new NextRequest(`http://localhost/api/routes-f/stream-fan-art-submission${query}`);
}

beforeEach(() => {
  jest.clearAllMocks();
  clearAllSubmissions();
});

describe("POST /api/routes-f/stream-fan-art-submission", () => {
  it("401 — requires an authenticated session", async () => {
    mockVerifySession.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });

    const res = await POST(postReq({ stream_id: "s1", image_url: "https://cdn.example.com/a.png" }));
    expect(res.status).toBe(401);
  });

  it("400 — stream_id is required", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "fan-1" });

    const res = await POST(postReq({ image_url: "https://cdn.example.com/a.png" }));
    expect(res.status).toBe(400);
  });

  it("400 — image_url is required", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "fan-1" });

    const res = await POST(postReq({ stream_id: "s1" }));
    expect(res.status).toBe(400);
  });

  it("400 — image_url must be a valid URL", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "fan-1" });

    const res = await POST(postReq({ stream_id: "s1", image_url: "not-a-url" }));
    expect(res.status).toBe(400);
  });

  it("400 — caption over the length cap is rejected", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "fan-1" });

    const res = await POST(
      postReq({ stream_id: "s1", image_url: "https://cdn.example.com/a.png", caption: "x".repeat(281) })
    );
    expect(res.status).toBe(400);
  });

  it("201 — creates a submission for an authenticated fan, attributed to their session", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "fan-1" });

    const res = await POST(
      postReq({ stream_id: "s1", image_url: "https://cdn.example.com/a.png", caption: "love this stream!" })
    );
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.stream_id).toBe("s1");
    expect(body.submitter_id).toBe("fan-1");
    expect(body.image_url).toBe("https://cdn.example.com/a.png");
    expect(body.caption).toBe("love this stream!");
    expect(typeof body.id).toBe("string");
    expect(typeof body.submitted_at).toBe("string");
  });

  it("defaults caption to null when omitted", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "fan-1" });

    const res = await POST(postReq({ stream_id: "s1", image_url: "https://cdn.example.com/a.png" }));
    const body = await res.json();
    expect(body.caption).toBeNull();
  });

  it("400 — rejects a new submission once the per-stream cap is reached", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "fan-1" });

    for (let i = 0; i < MAX_SUBMISSIONS_PER_STREAM; i++) {
      addSubmission({ stream_id: "full-stream", submitter_id: `fan-${i}`, image_url: "https://cdn.example.com/a.png", caption: null });
    }

    const res = await POST(postReq({ stream_id: "full-stream", image_url: "https://cdn.example.com/b.png" }));
    expect(res.status).toBe(400);
  });
});

describe("GET /api/routes-f/stream-fan-art-submission", () => {
  it("400 — stream_id is required", async () => {
    const res = await GET(getReq(""));
    expect(res.status).toBe(400);
  });

  it("returns an empty list for a stream with no submissions", async () => {
    const res = await GET(getReq("?stream_id=s1"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ stream_id: "s1", submissions: [] });
  });

  it("returns submissions for a stream, without requiring auth", async () => {
    addSubmission({ stream_id: "s1", submitter_id: "fan-1", image_url: "https://cdn.example.com/a.png", caption: "nice" });

    const res = await GET(getReq("?stream_id=s1"));
    const body = await res.json();
    expect(body.submissions).toHaveLength(1);
    expect(body.submissions[0].image_url).toBe("https://cdn.example.com/a.png");
    expect(mockVerifySession).not.toHaveBeenCalled();
  });

  it("only returns submissions for the requested stream", async () => {
    addSubmission({ stream_id: "s1", submitter_id: "fan-1", image_url: "https://cdn.example.com/a.png", caption: null });
    addSubmission({ stream_id: "s2", submitter_id: "fan-2", image_url: "https://cdn.example.com/b.png", caption: null });

    const res = await GET(getReq("?stream_id=s1"));
    const body = await res.json();
    expect(body.submissions).toHaveLength(1);
    expect(body.submissions[0].stream_id).toBe("s1");
  });
});
