/**
 * @jest-environment node
 */
jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));

import { NextRequest } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { POST } from "../route";

function req(body: unknown) {
  return new NextRequest("http://localhost/api/routes-f/wallet-recurring-tip-cancel", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/routes-f/wallet-recurring-tip-cancel", () => {
  beforeEach(() => {
    (verifySession as jest.Mock).mockResolvedValue({ ok: true, userId: "user_1" });
  });

  it("cancels a recurring tip", async () => {
    const res = await POST(req({ tipId: "tip_1" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("cancelled");
  });

  it("rejects a missing tipId", async () => {
    const res = await POST(req({}));
    expect(res.status).toBe(400);
  });
});
