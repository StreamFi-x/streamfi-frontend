/**
 * @jest-environment node
 */
jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));

import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { GET, POST, PATCH, _resetStore } from "../route";

const mockVerifySession = verifySession as jest.Mock;

function postReq(body: unknown) {
  return new NextRequest("http://localhost/api/routes-f/tip-anonymous-reveal-request", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

function patchReq(body: unknown) {
  return new NextRequest("http://localhost/api/routes-f/tip-anonymous-reveal-request", {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

function getReq(query: string) {
  return new NextRequest(`http://localhost/api/routes-f/tip-anonymous-reveal-request${query}`);
}

beforeEach(() => {
  jest.clearAllMocks();
  _resetStore();
});

describe("POST /api/routes-f/tip-anonymous-reveal-request", () => {
  it("401 — requires an authenticated session", async () => {
    mockVerifySession.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });

    const res = await POST(postReq({ creator_id: "c1", viewer_id: "v1" }));
    expect(res.status).toBe(401);
  });

  it("403 — only the creator can request a reveal from their own viewer", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "someone-else" });

    const res = await POST(postReq({ creator_id: "c1", viewer_id: "v1" }));
    expect(res.status).toBe(403);
  });

  it("201 — creates a pending reveal request", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "c1" });

    const res = await POST(postReq({ creator_id: "c1", viewer_id: "v1" }));
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.status).toBe("pending");
    expect(body.creator_id).toBe("c1");
    expect(body.viewer_id).toBe("v1");
  });

  it("400 — rejects a duplicate pending request for the same viewer", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "c1" });

    await POST(postReq({ creator_id: "c1", viewer_id: "v1" }));
    const res = await POST(postReq({ creator_id: "c1", viewer_id: "v1" }));
    expect(res.status).toBe(400);
  });
});

describe("GET /api/routes-f/tip-anonymous-reveal-request", () => {
  it("403 — a viewer cannot read another viewer's reveal requests", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "someone-else" });

    const res = await GET(getReq("?viewer_id=v1"));
    expect(res.status).toBe(403);
  });

  it("lists pending requests addressed to the viewer", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "c1" });
    await POST(postReq({ creator_id: "c1", viewer_id: "v1" }));

    mockVerifySession.mockResolvedValue({ ok: true, userId: "v1" });
    const res = await GET(getReq("?viewer_id=v1"));
    const body = await res.json();
    expect(body.requests).toHaveLength(1);
    expect(body.requests[0].creator_id).toBe("c1");
  });
});

describe("PATCH /api/routes-f/tip-anonymous-reveal-request", () => {
  it("404 — responding to an unknown request fails", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "v1" });

    const res = await PATCH(patchReq({ request_id: "nope", viewer_id: "v1", approve: true }));
    expect(res.status).toBe(404);
  });

  it("403 — a viewer cannot respond to someone else's request", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "c1" });
    const created = await POST(postReq({ creator_id: "c1", viewer_id: "v1" }));
    const { request_id } = await created.json();

    mockVerifySession.mockResolvedValue({ ok: true, userId: "someone-else" });
    const res = await PATCH(patchReq({ request_id, viewer_id: "v1", approve: true }));
    expect(res.status).toBe(403);
  });

  it("approves a pending request for its own viewer", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "c1" });
    const created = await POST(postReq({ creator_id: "c1", viewer_id: "v1" }));
    const { request_id } = await created.json();

    mockVerifySession.mockResolvedValue({ ok: true, userId: "v1" });
    const res = await PATCH(patchReq({ request_id, viewer_id: "v1", approve: true }));
    expect(res.status).toBe(200);
    expect((await res.json()).status).toBe("approved");
  });

  it("400 — cannot respond to an already-resolved request again", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "c1" });
    const created = await POST(postReq({ creator_id: "c1", viewer_id: "v1" }));
    const { request_id } = await created.json();

    mockVerifySession.mockResolvedValue({ ok: true, userId: "v1" });
    await PATCH(patchReq({ request_id, viewer_id: "v1", approve: false }));
    const res = await PATCH(patchReq({ request_id, viewer_id: "v1", approve: true }));
    expect(res.status).toBe(400);
  });
});
