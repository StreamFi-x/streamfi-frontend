/**
 * @jest-environment node
 */
jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));

import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { GET, POST, _resetStore } from "../route";
import { _resetStore as _resetFreezeStore, setBalance } from "../../viewer-streak-freeze/store";

const mockVerifySession = verifySession as jest.Mock;

function getReq(query: string) {
  return new NextRequest(`http://localhost/api/routes-f/viewer-streak-freeze-use${query}`);
}

function postReq(body: unknown) {
  return new NextRequest("http://localhost/api/routes-f/viewer-streak-freeze-use", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  _resetStore();
  _resetFreezeStore();
});

describe("POST /api/routes-f/viewer-streak-freeze-use", () => {
  it("401 — requires an authenticated session", async () => {
    mockVerifySession.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });

    const res = await POST(postReq({ viewer_id: "v1", creator_id: "c1" }));
    expect(res.status).toBe(401);
  });

  it("400 — rejects a malformed on_date", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "v1" });

    const res = await POST(postReq({ viewer_id: "v1", creator_id: "c1", on_date: "not-a-date" }));
    expect(res.status).toBe(400);
  });

  it("403 — a viewer cannot spend another viewer's freeze", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "someone-else" });

    const res = await POST(postReq({ viewer_id: "v1", creator_id: "c1" }));
    expect(res.status).toBe(403);
  });

  it("400 — fails when no freezes are available", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "v1" });

    const res = await POST(postReq({ viewer_id: "v1", creator_id: "c1" }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/no freezes available/i);
  });

  it("spends one freeze and decrements the shared balance", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "v1" });
    setBalance({ viewer_id: "v1", creator_id: "c1", freezes_available: 2, updated_at: new Date(0).toISOString() });

    const res = await POST(postReq({ viewer_id: "v1", creator_id: "c1", on_date: "2026-07-01" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.freezes_available).toBe(1);
    expect(body.used_on).toBe("2026-07-01");
  });

  it("400 — rejects a second freeze use for the same day already covered", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "v1" });
    setBalance({ viewer_id: "v1", creator_id: "c1", freezes_available: 2, updated_at: new Date(0).toISOString() });

    await POST(postReq({ viewer_id: "v1", creator_id: "c1", on_date: "2026-07-01" }));
    const res = await POST(postReq({ viewer_id: "v1", creator_id: "c1", on_date: "2026-07-01" }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/already used/i);
  });
});

describe("GET /api/routes-f/viewer-streak-freeze-use", () => {
  it("403 — a viewer cannot read another viewer's history", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "someone-else" });

    const res = await GET(getReq("?viewer_id=v1&creator_id=c1"));
    expect(res.status).toBe(403);
  });

  it("returns an empty history for a pair that has never used a freeze", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "v1" });

    const res = await GET(getReq("?viewer_id=v1&creator_id=c1"));
    const body = await res.json();
    expect(body.history).toEqual([]);
  });

  it("returns usage history after a freeze has been spent", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "v1" });
    setBalance({ viewer_id: "v1", creator_id: "c1", freezes_available: 1, updated_at: new Date(0).toISOString() });

    await POST(postReq({ viewer_id: "v1", creator_id: "c1", on_date: "2026-07-01" }));
    const res = await GET(getReq("?viewer_id=v1&creator_id=c1"));
    const body = await res.json();
    expect(body.history).toHaveLength(1);
    expect(body.history[0].used_on).toBe("2026-07-01");
  });
});
