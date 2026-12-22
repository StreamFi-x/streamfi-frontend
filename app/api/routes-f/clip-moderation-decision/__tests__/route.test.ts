/**
 * @jest-environment node
 */
jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));

import { NextRequest } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { POST } from "../route";

function req(body: unknown) {
  return new NextRequest("http://localhost/api/routes-f/clip-moderation-decision", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/routes-f/clip-moderation-decision", () => {
  beforeEach(() => {
    (verifySession as jest.Mock).mockResolvedValue({ ok: true, userId: "mod_1" });
  });

  it("records an approve decision", async () => {
    const res = await POST(req({ clipId: "clip_1", decision: "approve" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.decision).toBe("approve");
  });

  it("rejects an unknown decision", async () => {
    const res = await POST(req({ clipId: "clip_1", decision: "maybe" }));
    expect(res.status).toBe(400);
  });
});
