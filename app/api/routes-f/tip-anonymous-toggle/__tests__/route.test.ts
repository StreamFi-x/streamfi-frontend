/**
 * @jest-environment node
 */
jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));

import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { GET, POST, _resetStore } from "../route";

const mockVerifySession = verifySession as jest.Mock;

function getReq(query: string) {
  return new NextRequest(`http://localhost/api/routes-f/tip-anonymous-toggle${query}`);
}

function postReq(body: unknown) {
  return new NextRequest("http://localhost/api/routes-f/tip-anonymous-toggle", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  _resetStore();
});

describe("GET /api/routes-f/tip-anonymous-toggle", () => {
  it("401 — requires an authenticated session", async () => {
    mockVerifySession.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });

    const res = await GET(getReq("?viewer_id=v1&creator_id=c1"));
    expect(res.status).toBe(401);
  });

  it("400 — viewer_id and creator_id are required", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "v1" });

    expect((await GET(getReq("?creator_id=c1"))).status).toBe(400);
    expect((await GET(getReq("?viewer_id=v1"))).status).toBe(400);
  });

  it("403 — a viewer cannot read another viewer's preference", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "someone-else" });

    const res = await GET(getReq("?viewer_id=v1&creator_id=c1"));
    expect(res.status).toBe(403);
  });

  it("defaults to anonymous: false for a pair with no preference set", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "v1" });

    const res = await GET(getReq("?viewer_id=v1&creator_id=c1"));
    expect(res.status).toBe(200);
    expect((await res.json()).anonymous).toBe(false);
  });
});

describe("POST /api/routes-f/tip-anonymous-toggle", () => {
  it("401 — requires an authenticated session", async () => {
    mockVerifySession.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });

    const res = await POST(postReq({ viewer_id: "v1", creator_id: "c1", anonymous: true }));
    expect(res.status).toBe(401);
  });

  it("400 — anonymous must be a boolean", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "v1" });

    const res = await POST(postReq({ viewer_id: "v1", creator_id: "c1", anonymous: "yes" }));
    expect(res.status).toBe(400);
  });

  it("403 — a viewer cannot set another viewer's preference", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "someone-else" });

    const res = await POST(postReq({ viewer_id: "v1", creator_id: "c1", anonymous: true }));
    expect(res.status).toBe(403);
  });

  it("turns anonymous tipping on for the owner", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "v1" });

    const res = await POST(postReq({ viewer_id: "v1", creator_id: "c1", anonymous: true }));
    expect(res.status).toBe(200);
    expect((await res.json()).anonymous).toBe(true);
  });

  it("persists the preference across requests until toggled back off", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "v1" });

    await POST(postReq({ viewer_id: "v1", creator_id: "c1", anonymous: true }));
    let res = await GET(getReq("?viewer_id=v1&creator_id=c1"));
    expect((await res.json()).anonymous).toBe(true);

    await POST(postReq({ viewer_id: "v1", creator_id: "c1", anonymous: false }));
    res = await GET(getReq("?viewer_id=v1&creator_id=c1"));
    expect((await res.json()).anonymous).toBe(false);
  });
});
