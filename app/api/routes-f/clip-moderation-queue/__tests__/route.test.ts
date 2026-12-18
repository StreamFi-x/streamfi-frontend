import { NextRequest, NextResponse } from "next/server";
import { authorizeAdmin } from "@/lib/admin-auth";
import { GET } from "../route";
import { clearModerationQueue, enqueueReport } from "../store";

jest.mock("@/lib/admin-auth", () => ({
  ...jest.requireActual("@/lib/admin-auth"),
  authorizeAdmin: jest.fn(),
}));
const mockedAuthorize = authorizeAdmin as jest.Mock;

function req(query = "") {
  return new NextRequest(`http://localhost/api/routes-f/clip-moderation-queue${query}`);
}

function asAdmin(role: "moderator" | "support" | "super_admin") {
  mockedAuthorize.mockResolvedValue({
    ok: true,
    response: null,
    admin: { userId: "admin-1", privyId: null, role },
  });
}

beforeEach(() => {
  clearModerationQueue();
  asAdmin("moderator");
  enqueueReport({ reportId: "r2", clipId: "clip-b", reason: "spam", createdAt: 2000 });
  enqueueReport({ reportId: "r1", clipId: "clip-a", reason: "abuse", createdAt: 1000 });
});

describe("GET clip-moderation-queue", () => {
  it("lists pending reports oldest first", async () => {
    const res = await GET(req());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.count).toBe(2);
    expect(body.reports.map((r: { report_id: string }) => r.report_id)).toEqual(["r1", "r2"]);
    expect(body.reports[0]).toEqual({
      report_id: "r1",
      clip_id: "clip-a",
      reason: "abuse",
      created_at: new Date(1000).toISOString(),
    });
  });

  it("respects limit", async () => {
    const body = await (await GET(req("?limit=1"))).json();
    expect(body.reports).toHaveLength(1);
  });

  it("passes through the admin check's rejection response", async () => {
    mockedAuthorize.mockResolvedValue({
      ok: false,
      admin: null,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });
    expect((await GET(req())).status).toBe(401);
  });

  it("returns 403 for a support admin, who lacks moderation access", async () => {
    asAdmin("support");
    expect((await GET(req())).status).toBe(403);
  });

  it("allows a super_admin", async () => {
    asAdmin("super_admin");
    expect((await GET(req())).status).toBe(200);
  });

  it("rejects an out-of-range or non-integer limit with 400", async () => {
    expect((await GET(req("?limit=0"))).status).toBe(400);
    expect((await GET(req("?limit=101"))).status).toBe(400);
    expect((await GET(req("?limit=1.5"))).status).toBe(400);
  });
});
