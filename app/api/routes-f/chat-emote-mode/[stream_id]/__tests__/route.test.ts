/**
 * @jest-environment node
 */
jest.mock("@vercel/postgres", () => ({ sql: jest.fn() }));
jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));

import { sql } from "@vercel/postgres";
import { NextRequest } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { DELETE } from "../route";

describe("DELETE /api/routes-f/chat-emote-mode/[stream_id]", () => {
  it("403 — a non-owner cannot change another stream's chat config", async () => {
    (verifySession as jest.Mock).mockResolvedValue({
      ok: true,
      userId: "other-creator",
    });
    (sql as unknown as jest.Mock).mockResolvedValue({
      rows: [{ creator_id: "stream-owner" }],
    });

    const res = await DELETE(
      new NextRequest(
        "http://localhost/api/routes-f/chat-emote-mode/stream-1",
        { method: "DELETE" }
      ),
      { params: Promise.resolve({ stream_id: "stream-1" }) }
    );

    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe("Forbidden");
    // Only the ownership lookup ran; no UPDATE was issued.
    expect(sql).toHaveBeenCalledTimes(1);
  });
});
