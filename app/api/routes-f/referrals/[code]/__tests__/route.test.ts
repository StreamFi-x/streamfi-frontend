/**
 * @jest-environment node
 */
jest.mock("@/lib/db", () => ({ db: { query: jest.fn() } }));
jest.mock("@/lib/auth", () => ({ getAuthUser: jest.fn() }));

import { NextRequest } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { POST } from "../route";

describe("POST /api/routes-f/referrals/[code]", () => {
  it("400 — users cannot credit themselves with a referral", async () => {
    (getAuthUser as jest.Mock).mockResolvedValue({ id: "user-1" });
    const query = db.query as jest.Mock;
    query
      .mockResolvedValueOnce({
        rows: [{ id: "user-1", referred_by: null, created_at: new Date() }],
      })
      .mockResolvedValueOnce({ rows: [{ id: "user-1" }] });

    const res = await POST(
      new NextRequest("http://localhost/api/routes-f/referrals/alice-X7K2", {
        method: "POST",
      }),
      { params: Promise.resolve({ code: "alice-X7K2" }) }
    );

    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Cannot refer yourself");
    // Only the user and referrer lookups ran; no UPDATE was issued.
    expect(query).toHaveBeenCalledTimes(2);
  });
});
