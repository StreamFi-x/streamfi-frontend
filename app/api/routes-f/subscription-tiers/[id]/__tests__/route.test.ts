/**
 * @jest-environment node
 */
jest.mock("@vercel/postgres", () => ({ sql: jest.fn() }));
jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));

import { sql } from "@vercel/postgres";
import { NextRequest } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { PATCH } from "../route";

describe("PATCH /api/routes-f/subscription-tiers/[id]", () => {
  it("403 — a non-owner cannot lower another creator's tier price", async () => {
    (verifySession as jest.Mock).mockResolvedValue({
      ok: true,
      userId: "other-creator",
    });
    (sql as unknown as jest.Mock).mockResolvedValue({
      rows: [{ creator_id: "tier-owner" }],
    });

    const res = await PATCH(
      new NextRequest("http://localhost/api/routes-f/subscription-tiers/tier-1", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ price_usdc: 1 }),
      }),
      { params: Promise.resolve({ id: "tier-1" }) }
    );

    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe("Forbidden");
    // Only the ownership lookup ran; no UPDATE was issued.
    expect(sql).toHaveBeenCalledTimes(1);
  });
});
