/**
 * @jest-environment node
 */
jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));

import { NextRequest } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { POST } from "../route";

function req(body: unknown) {
  return new NextRequest("http://localhost/api/routes-f/creator-analytics-export-pdf", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/routes-f/creator-analytics-export-pdf", () => {
  beforeEach(() => {
    (verifySession as jest.Mock).mockResolvedValue({ ok: true, userId: "creator_1" });
  });

  it("returns a pdf export descriptor", async () => {
    const res = await POST(req({ creatorId: "creator_1", rangeDays: 7 }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.format).toBe("pdf");
  });

  it("rejects a missing creatorId", async () => {
    const res = await POST(req({}));
    expect(res.status).toBe(400);
  });
});
