/**
 * @jest-environment node
 */
jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));

import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { POST, _resetStore } from "../route";
import { MAX_TEMPLATES_PER_CREATOR, listTemplates, saveTemplate } from "../store";

const mockVerifySession = verifySession as jest.Mock;

function postReq(body: unknown) {
  return new NextRequest("http://localhost/api/routes-f/tip-goal-template-save", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  _resetStore();
});

describe("POST /api/routes-f/tip-goal-template-save", () => {
  it("401 — requires an authenticated session", async () => {
    mockVerifySession.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });

    const res = await POST(postReq({ creator_id: "c1", title: "Monthly goal", goal_usdc: 500 }));
    expect(res.status).toBe(401);
  });

  it("400 — title is required", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "c1" });

    const res = await POST(postReq({ creator_id: "c1", goal_usdc: 500 }));
    expect(res.status).toBe(400);
  });

  it("400 — goal_usdc must be a positive number", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "c1" });

    const res = await POST(postReq({ creator_id: "c1", title: "Monthly goal", goal_usdc: -5 }));
    expect(res.status).toBe(400);
  });

  it("403 — a creator cannot save a template for another creator", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "someone-else" });

    const res = await POST(postReq({ creator_id: "c1", title: "Monthly goal", goal_usdc: 500 }));
    expect(res.status).toBe(403);
  });

  it("201 — creates a new template for the owner", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "c1" });

    const res = await POST(postReq({ creator_id: "c1", title: "Monthly goal", goal_usdc: 500 }));
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.title).toBe("Monthly goal");
    expect(body.goal_usdc).toBe(500);
    expect(typeof body.template_id).toBe("string");
  });

  it("200 — saving the same title again overwrites instead of duplicating", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "c1" });

    await POST(postReq({ creator_id: "c1", title: "Monthly goal", goal_usdc: 500 }));
    const res = await POST(postReq({ creator_id: "c1", title: "Monthly goal", goal_usdc: 750 }));
    expect(res.status).toBe(200);

    const list = listTemplates("c1");
    expect(list).toHaveLength(1);
    expect(list[0].goal_usdc).toBe(750);
  });

  it(`400 — rejects a new (differently-titled) template once the cap of ${MAX_TEMPLATES_PER_CREATOR} is reached`, async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "c1" });

    for (let i = 0; i < MAX_TEMPLATES_PER_CREATOR; i++) {
      saveTemplate({ creator_id: "c1", title: `Goal ${i}`, goal_usdc: 100 });
    }

    const res = await POST(postReq({ creator_id: "c1", title: "One too many", goal_usdc: 100 }));
    expect(res.status).toBe(400);
  });
});
