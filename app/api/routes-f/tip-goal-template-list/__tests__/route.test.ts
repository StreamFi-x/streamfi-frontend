/**
 * @jest-environment node
 */
jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));

import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { GET } from "../route";
import { _resetStore, saveTemplate } from "../../tip-goal-template-save/store";

const mockVerifySession = verifySession as jest.Mock;

function getReq(query: string) {
  return new NextRequest(`http://localhost/api/routes-f/tip-goal-template-list${query}`);
}

beforeEach(() => {
  jest.clearAllMocks();
  _resetStore();
});

describe("GET /api/routes-f/tip-goal-template-list", () => {
  it("401 — requires an authenticated session", async () => {
    mockVerifySession.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });

    const res = await GET(getReq("?creator_id=c1"));
    expect(res.status).toBe(401);
  });

  it("400 — creator_id is required", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "c1" });

    const res = await GET(getReq(""));
    expect(res.status).toBe(400);
  });

  it("403 — a creator cannot list another creator's templates", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "someone-else" });

    const res = await GET(getReq("?creator_id=c1"));
    expect(res.status).toBe(403);
  });

  it("returns an empty list for a creator with no saved templates", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "c1" });

    const res = await GET(getReq("?creator_id=c1"));
    expect(res.status).toBe(200);
    expect((await res.json()).templates).toEqual([]);
  });

  it("returns templates saved via tip-goal-template-save, for the owner only", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "c1" });
    saveTemplate({ creator_id: "c1", title: "Monthly goal", goal_usdc: 500 });
    saveTemplate({ creator_id: "c2", title: "Other creator's goal", goal_usdc: 100 });

    const res = await GET(getReq("?creator_id=c1"));
    const body = await res.json();
    expect(body.templates).toHaveLength(1);
    expect(body.templates[0].title).toBe("Monthly goal");
  });
});
