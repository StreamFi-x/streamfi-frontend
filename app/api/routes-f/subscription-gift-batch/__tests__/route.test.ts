/**
 * @jest-environment node
 */
jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));

import { NextRequest } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { POST } from "../route";

const WALLET = "GBUOU34ED4N33ATTOR32IH34EYBCFR64XOPK4357PLI6GSCTVM7BA3HU";

function req(body: unknown) {
  return new NextRequest("http://localhost/api/routes-f/subscription-gift-batch", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/routes-f/subscription-gift-batch", () => {
  beforeEach(() => {
    (verifySession as jest.Mock).mockResolvedValue({ ok: true, userId: "user_1" });
  });

  it("creates a batch of gift intents", async () => {
    const res = await POST(
      req({ tierId: "tier_alpha_basic", recipientUserIds: ["a", "b"], gifterWallet: WALLET }),
    );
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.gifts).toHaveLength(2);
  });

  it("rejects an empty recipient list", async () => {
    const res = await POST(req({ tierId: "tier_alpha_basic", recipientUserIds: [], gifterWallet: WALLET }));
    expect(res.status).toBe(400);
  });
});
