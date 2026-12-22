/**
 * @jest-environment node
 */
jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));

import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { POST } from "../route";

const WALLET = "GBUOU34ED4N33ATTOR32IH34EYBCFR64XOPK4357PLI6GSCTVM7BA3HU";

function req(body: unknown) {
  return new NextRequest("http://localhost/api/routes-f/wallet-recurring-tip-setup", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/routes-f/wallet-recurring-tip-setup", () => {
  beforeEach(() => {
    (verifySession as jest.Mock).mockResolvedValue({ ok: true, userId: "user_1" });
  });

  it("creates a recurring tip", async () => {
    const res = await POST(
      req({ recipientId: "creator_1", amount: 5, intervalDays: 7, wallet: WALLET }),
    );
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.status).toBe("active");
  });

  it("rejects a missing wallet", async () => {
    const res = await POST(req({ recipientId: "creator_1", amount: 5, intervalDays: 7 }));
    expect(res.status).toBe(400);
  });

  it("returns 401 when the session is missing", async () => {
    (verifySession as jest.Mock).mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });
    const res = await POST(
      req({ recipientId: "creator_1", amount: 5, intervalDays: 7, wallet: WALLET }),
    );
    expect(res.status).toBe(401);
  });
});
