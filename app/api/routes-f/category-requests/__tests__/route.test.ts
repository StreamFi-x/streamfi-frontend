/**
 * @jest-environment node
 */
jest.mock("@vercel/postgres", () => ({ sql: jest.fn() }));
jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));
jest.mock("@/lib/audit/workflow-events", () => ({
  recordWorkflowEvent: jest.fn(),
}));

import { sql } from "@vercel/postgres";
import { NextRequest, NextResponse } from "next/server";
import { recordWorkflowEvent } from "@/lib/audit/workflow-events";
import { verifySession } from "@/lib/auth/verify-session";
import { POST } from "../route";

describe("POST /api/routes-f/category-requests", () => {
  it("401 — an unauthenticated application writes nothing", async () => {
    (verifySession as jest.Mock).mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });

    const res = await POST(
      new NextRequest("http://localhost/api/routes-f/category-requests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: "Speedrunning",
          rationale: "Many viewers have asked for this category",
        }),
      })
    );

    expect(res.status).toBe(401);
    expect(sql).not.toHaveBeenCalled();
    expect(recordWorkflowEvent).not.toHaveBeenCalled();
  });
});
