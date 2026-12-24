/**
 * @jest-environment node
 */
jest.mock("@/lib/auth/verify-session", () => ({
  verifySession: jest.fn(),
}));

import { NextRequest } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { GET } from "../route";
import { modStore } from "@/app/api/routes-f/mod-team/route";
import {
  logModerationAction,
  __resetAuditLogStore,
} from "@/app/api/routes-f/moderation-audit-log/store";

const verifySessionMock = verifySession as jest.Mock;
const CREATOR_ID = "creator_001";
const OWNER_ID = CREATOR_ID;
const MOD_ID = "mod_1";
const OTHER_USER = "random_viewer";

function makeRequest(query: string) {
  return new NextRequest(`http://localhost/api/routes-f/moderation-mod-performance-report-export${query}`);
}

function mockSession(userId: string) {
  verifySessionMock.mockResolvedValue({
    ok: true,
    userId,
    wallet: null,
    privyId: "did:privy:abc",
    username: "user",
    email: "user@example.com",
  });
}

function mockUnauthenticated() {
  verifySessionMock.mockResolvedValue({
    ok: false,
    response: new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 }),
  });
}

describe("routes-f moderation-mod-performance-report-export", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    __resetAuditLogStore();
    modStore.clear();
    modStore.set(`${CREATOR_ID}:${MOD_ID}`, {
      creator_id: CREATOR_ID,
      viewer_id: MOD_ID,
      role: "mod",
      added_at: new Date().toISOString(),
    });
  });

  it("returns 401 for unauthenticated requests", async () => {
    mockUnauthenticated();
    const res = await GET(makeRequest(`?creator_id=${CREATOR_ID}`));
    expect(res.status).toBe(401);
  });

  it("returns 400 when creator_id is missing", async () => {
    mockSession(OWNER_ID);
    const res = await GET(makeRequest(""));
    expect(res.status).toBe(400);
  });

  it("returns 400 for an invalid from/to date", async () => {
    mockSession(OWNER_ID);
    const res = await GET(makeRequest(`?creator_id=${CREATOR_ID}&from=not-a-date`));
    expect(res.status).toBe(400);
  });

  it("returns 403 for a caller who is not a moderator or owner", async () => {
    mockSession(OTHER_USER);
    const res = await GET(makeRequest(`?creator_id=${CREATOR_ID}`));
    expect(res.status).toBe(403);
  });

  it("returns an empty CSV (header only) when there are no audit entries", async () => {
    mockSession(OWNER_ID);
    const res = await GET(makeRequest(`?creator_id=${CREATOR_ID}`));
    const csv = await res.text();

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/csv");
    expect(csv).toBe("moderator_id,bans,unbans,timeouts,message_deletes,appeals_resolved\r\n");
  });

  it("aggregates actions per moderator into CSV rows", async () => {
    logModerationAction({ creator_id: CREATOR_ID, moderator_id: MOD_ID, action: "ban" });
    logModerationAction({ creator_id: CREATOR_ID, moderator_id: MOD_ID, action: "ban" });
    logModerationAction({ creator_id: CREATOR_ID, moderator_id: MOD_ID, action: "timeout" });
    logModerationAction({ creator_id: CREATOR_ID, moderator_id: MOD_ID, action: "appeal_accept" });
    logModerationAction({ creator_id: CREATOR_ID, moderator_id: OWNER_ID, action: "unban" });
    // Different channel — must not leak into this report.
    logModerationAction({ creator_id: "other_channel", moderator_id: MOD_ID, action: "ban" });

    mockSession(OWNER_ID);
    const res = await GET(makeRequest(`?creator_id=${CREATOR_ID}`));
    const csv = await res.text();
    const lines = csv.trim().split("\r\n");

    expect(lines[0]).toBe("moderator_id,bans,unbans,timeouts,message_deletes,appeals_resolved");
    expect(lines).toContain(`${MOD_ID},2,0,1,0,1`);
    expect(lines).toContain(`${OWNER_ID},0,1,0,0,0`);
    expect(lines).toHaveLength(3);
  });

  it("filters entries by the from/to range", async () => {
    logModerationAction({ creator_id: CREATOR_ID, moderator_id: MOD_ID, action: "ban" });

    mockSession(OWNER_ID);
    const futureFrom = new Date(Date.now() + 60_000).toISOString();
    const res = await GET(makeRequest(`?creator_id=${CREATOR_ID}&from=${futureFrom}`));
    const csv = await res.text();

    expect(csv).toBe("moderator_id,bans,unbans,timeouts,message_deletes,appeals_resolved\r\n");
  });

  it("sets a Content-Disposition header suggesting a filename", async () => {
    mockSession(OWNER_ID);
    const res = await GET(makeRequest(`?creator_id=${CREATOR_ID}`));
    expect(res.headers.get("Content-Disposition")).toContain(`mod-performance-${CREATOR_ID}.csv`);
  });
});
