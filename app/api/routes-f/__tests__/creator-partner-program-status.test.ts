/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { GET, POST, partnerRecords, adminUsers } from "../creator-partner-program-status/route";

const CREATOR  = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const OTHER    = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const ADMIN    = "cccccccc-cccc-cccc-cccc-cccccccccccc";

jest.mock("@/lib/auth/verify-session", () => ({
  verifySession: jest.fn().mockImplementation((req: Request) => {
    const userId = (req as NextRequest).headers?.get("x-user-id") ?? CREATOR;
    return Promise.resolve({ ok: true, userId, wallet: null });
  }),
}));

const makeGet = (creatorId: string) =>
  new NextRequest(`http://localhost/api/routes-f/creator-partner-program-status?creator_id=${creatorId}`);

const makePost = (body: unknown, userId = CREATOR) =>
  new NextRequest("http://localhost/api/routes-f/creator-partner-program-status", {
    method: "POST",
    headers: { "content-type": "application/json", "x-user-id": userId },
    body: JSON.stringify(body),
  });

describe("GET", () => {
  beforeEach(() => { partnerRecords.clear(); adminUsers.clear(); });

  it("returns none status when no record exists", async () => {
    const res = await GET(makeGet(CREATOR));
    expect(res.status).toBe(200);
    expect((await res.json()).partner.status).toBe("none");
  });

  it("returns existing partner record", async () => {
    partnerRecords.set(CREATOR, { creator_id: CREATOR, status: "active", applied_at: new Date().toISOString(), reviewed_at: new Date().toISOString(), reviewer_id: ADMIN, reason: null, activated_at: new Date().toISOString() });
    expect((await (await GET(makeGet(CREATOR))).json()).partner.status).toBe("active");
  });

  it("returns 400 for invalid UUID", async () => {
    expect((await GET(makeGet("bad"))).status).toBe(400);
  });
});

describe("POST — apply", () => {
  beforeEach(() => { partnerRecords.clear(); adminUsers.clear(); });

  it("creates pending application and returns 201", async () => {
    const res = await POST(makePost({ creator_id: CREATOR, action: "apply" }));
    expect(res.status).toBe(201);
    expect((await res.json()).partner.status).toBe("pending");
  });

  it("returns 409 when already pending", async () => {
    await POST(makePost({ creator_id: CREATOR, action: "apply" }));
    expect((await POST(makePost({ creator_id: CREATOR, action: "apply" }))).status).toBe(409);
  });

  it("returns 409 when already active", async () => {
    partnerRecords.set(CREATOR, { creator_id: CREATOR, status: "active", applied_at: null, reviewed_at: null, reviewer_id: null, reason: null, activated_at: null });
    expect((await POST(makePost({ creator_id: CREATOR, action: "apply" }))).status).toBe(409);
  });

  it("returns 403 when creator_id doesn't match session", async () => {
    expect((await POST(makePost({ creator_id: OTHER, action: "apply" }, CREATOR))).status).toBe(403);
  });

  it("allows re-application after rejection", async () => {
    partnerRecords.set(CREATOR, { creator_id: CREATOR, status: "rejected", applied_at: null, reviewed_at: null, reviewer_id: null, reason: null, activated_at: null });
    expect((await POST(makePost({ creator_id: CREATOR, action: "apply" }))).status).toBe(201);
  });
});

describe("POST — withdraw", () => {
  beforeEach(() => { partnerRecords.clear(); adminUsers.clear(); });

  it("withdraws a pending application", async () => {
    await POST(makePost({ creator_id: CREATOR, action: "apply" }));
    const res = await POST(makePost({ creator_id: CREATOR, action: "withdraw" }));
    expect(res.status).toBe(200);
    expect((await res.json()).partner.status).toBe("withdrawn");
  });

  it("returns 409 when no pending application", async () => {
    expect((await POST(makePost({ creator_id: CREATOR, action: "withdraw" }))).status).toBe(409);
  });
});

describe("POST — approve / reject (admin)", () => {
  beforeEach(() => {
    partnerRecords.clear(); adminUsers.clear(); adminUsers.add(ADMIN);
    partnerRecords.set(CREATOR, { creator_id: CREATOR, status: "pending", applied_at: new Date().toISOString(), reviewed_at: null, reviewer_id: null, reason: null, activated_at: null });
  });

  it("admin approves pending application", async () => {
    const res = await POST(makePost({ creator_id: CREATOR, action: "approve" }, ADMIN));
    expect(res.status).toBe(200);
    expect((await res.json()).partner.status).toBe("active");
  });

  it("admin rejects pending application", async () => {
    const res = await POST(makePost({ creator_id: CREATOR, action: "reject", reason: "Insufficient views" }, ADMIN));
    expect(res.status).toBe(200);
    expect((await res.json()).partner.status).toBe("rejected");
  });

  it("returns 403 for non-admin reviewer", async () => {
    expect((await POST(makePost({ creator_id: CREATOR, action: "approve" }, OTHER))).status).toBe(403);
  });

  it("returns 409 when no pending application to review", async () => {
    partnerRecords.set(CREATOR, { ...partnerRecords.get(CREATOR)!, status: "active" });
    expect((await POST(makePost({ creator_id: CREATOR, action: "approve" }, ADMIN))).status).toBe(409);
  });
});
