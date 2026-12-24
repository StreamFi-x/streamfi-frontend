/**
 * @jest-environment node
 */
jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));

import { NextRequest } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { POST } from "../route";

function req(body: unknown) {
  return new NextRequest("http://localhost/api/routes-f/stream-replay-skip-intro", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/routes-f/stream-replay-skip-intro", () => {
  beforeEach(() => {
    (verifySession as jest.Mock).mockResolvedValue({ ok: true, userId: "viewer_1" });
  });

  it("returns the skip target", async () => {
    const res = await POST(req({ streamId: "stream_1", introEndSeconds: 42 }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.skipToSeconds).toBe(42);
  });

  it("rejects a negative introEndSeconds", async () => {
    const res = await POST(req({ streamId: "stream_1", introEndSeconds: -1 }));
    expect(res.status).toBe(400);
  });
});
