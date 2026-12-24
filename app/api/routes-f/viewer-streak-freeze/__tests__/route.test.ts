/**
 * @jest-environment node
 */
jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));

import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { GET, POST, _resetStore } from "../route";
import { MAX_FREEZES } from "../store";

const mockVerifySession = verifySession as jest.Mock;

function getReq(query: string) {
  return new NextRequest(`http://localhost/api/routes-f/viewer-streak-freeze${query}`);
}

function postReq(body: unknown) {
  return new NextRequest("http://localhost/api/routes-f/viewer-streak-freeze", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  _resetStore();
});

describe("GET /api/routes-f/viewer-streak-freeze", () => {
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

  it("403 — a viewer cannot read another viewer's balance", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "someone-else" });

    const res = await GET(getReq("?viewer_id=v1&creator_id=c1"));
    expect(res.status).toBe(403);
  });

  it("defaults to zero freezes for a pair with no history", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "v1" });

    const res = await GET(getReq("?viewer_id=v1&creator_id=c1"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.freezes_available).toBe(0);
  });
});

describe("POST /api/routes-f/viewer-streak-freeze", () => {
  it("401 — requires an authenticated session", async () => {
    mockVerifySession.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });

    const res = await POST(postReq({ viewer_id: "v1", creator_id: "c1" }));
    expect(res.status).toBe(401);
  });

  it("400 — rejects a non-positive amount", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "v1" });

    const res = await POST(postReq({ viewer_id: "v1", creator_id: "c1", amount: 0 }));
    expect(res.status).toBe(400);
  });

  it("403 — a viewer cannot grant freezes to another viewer's balance", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "someone-else" });

    const res = await POST(postReq({ viewer_id: "v1", creator_id: "c1" }));
    expect(res.status).toBe(403);
  });

  it("grants a single freeze by default", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "v1" });

    const res = await POST(postReq({ viewer_id: "v1", creator_id: "c1" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.freezes_available).toBe(1);
  });

  it("accumulates freezes across multiple grants", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "v1" });

    await POST(postReq({ viewer_id: "v1", creator_id: "c1" }));
    const res = await POST(postReq({ viewer_id: "v1", creator_id: "c1", amount: 2 }));
    const body = await res.json();
    expect(body.freezes_available).toBe(3);
  });

  it(`caps freezes at MAX_FREEZES (${MAX_FREEZES})`, async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "v1" });

    await POST(postReq({ viewer_id: "v1", creator_id: "c1", amount: MAX_FREEZES }));
    const res = await POST(postReq({ viewer_id: "v1", creator_id: "c1", amount: 5 }));
    const body = await res.json();
    expect(body.freezes_available).toBe(MAX_FREEZES);
  });
});
