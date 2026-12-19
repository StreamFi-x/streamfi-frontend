/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import {
  GET,
  POST,
  verificationRecords,
  userRoles,
} from "../creator-verification-badge-status/route";

const CREATOR_ID = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const OTHER_ID   = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const ADMIN_ID   = "cccccccc-cccc-cccc-cccc-cccccccccccc";

jest.mock("@/lib/auth/verify-session", () => ({
  verifySession: jest.fn().mockImplementation((req: Request) => {
    const userId =
      (req as NextRequest).headers?.get("x-user-id") ?? CREATOR_ID;
    return Promise.resolve({ ok: true, userId, wallet: null });
  }),
}));

function makeGet(creatorId: string) {
  return new NextRequest(
    `http://localhost/api/routes-f/creator-verification-badge-status?creator_id=${creatorId}`
  );
}

function makePost(body: unknown, userId = CREATOR_ID) {
  return new NextRequest(
    "http://localhost/api/routes-f/creator-verification-badge-status",
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-user-id": userId },
      body: JSON.stringify(body),
    }
  );
}

describe("GET /api/routes-f/creator-verification-badge-status", () => {
  beforeEach(() => { verificationRecords.clear(); userRoles.clear(); });

  it("returns none status when no record exists", async () => {
    const res = await GET(makeGet(CREATOR_ID));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.verification.status).toBe("none");
    expect(data.verification.creator_id).toBe(CREATOR_ID);
  });

  it("returns existing verification record", async () => {
    verificationRecords.set(CREATOR_ID, {
      creator_id: CREATOR_ID, status: "verified",
      submitted_at: new Date().toISOString(), reviewed_at: new Date().toISOString(),
      reviewer_id: ADMIN_ID, reason: null, badge_granted_at: new Date().toISOString(),
    });
    const res = await GET(makeGet(CREATOR_ID));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.verification.status).toBe("verified");
  });

  it("returns 400 for invalid UUID", async () => {
    const res = await GET(makeGet("not-a-uuid"));
    expect(res.status).toBe(400);
  });
});

describe("POST /api/routes-f/creator-verification-badge-status — submit", () => {
  beforeEach(() => { verificationRecords.clear(); userRoles.clear(); });

  it("submits a verification request and returns 201", async () => {
    const res = await POST(makePost({ creator_id: CREATOR_ID, action: "submit" }));
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.verification.status).toBe("pending");
    expect(data.verification.submitted_at).not.toBeNull();
  });

  it("includes optional reason in submission", async () => {
    const res = await POST(makePost({ creator_id: CREATOR_ID, action: "submit", reason: "Top streamer" }));
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.verification.reason).toBe("Top streamer");
  });

  it("returns 403 when creator_id does not match session", async () => {
    const res = await POST(makePost({ creator_id: OTHER_ID, action: "submit" }, CREATOR_ID));
    expect(res.status).toBe(403);
  });

  it("returns 409 when a request is already pending", async () => {
    await POST(makePost({ creator_id: CREATOR_ID, action: "submit" }));
    const res = await POST(makePost({ creator_id: CREATOR_ID, action: "submit" }));
    expect(res.status).toBe(409);
  });

  it("returns 409 when creator is already verified", async () => {
    verificationRecords.set(CREATOR_ID, {
      creator_id: CREATOR_ID, status: "verified",
      submitted_at: new Date().toISOString(), reviewed_at: new Date().toISOString(),
      reviewer_id: ADMIN_ID, reason: null, badge_granted_at: new Date().toISOString(),
    });
    const res = await POST(makePost({ creator_id: CREATOR_ID, action: "submit" }));
    expect(res.status).toBe(409);
  });

  it("allows re-submission after rejection", async () => {
    verificationRecords.set(CREATOR_ID, {
      creator_id: CREATOR_ID, status: "rejected",
      submitted_at: new Date().toISOString(), reviewed_at: new Date().toISOString(),
      reviewer_id: ADMIN_ID, reason: "Insufficient activity", badge_granted_at: null,
    });
    const res = await POST(makePost({ creator_id: CREATOR_ID, action: "submit" }));
    expect(res.status).toBe(201);
  });
});

describe("POST /api/routes-f/creator-verification-badge-status — revoke", () => {
  beforeEach(() => {
    verificationRecords.clear();
    userRoles.clear();
    // Seed a verified creator
    verificationRecords.set(CREATOR_ID, {
      creator_id: CREATOR_ID, status: "verified",
      submitted_at: new Date().toISOString(), reviewed_at: new Date().toISOString(),
      reviewer_id: ADMIN_ID, reason: null, badge_granted_at: new Date().toISOString(),
    });
    userRoles.set(ADMIN_ID, "admin");
  });

  it("admin can revoke a verified badge", async () => {
    const res = await POST(makePost({ creator_id: CREATOR_ID, action: "revoke", reason: "Policy violation" }, ADMIN_ID));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.verification.status).toBe("revoked");
    expect(data.verification.reviewer_id).toBe(ADMIN_ID);
  });

  it("returns 403 when non-admin tries to revoke", async () => {
    const res = await POST(makePost({ creator_id: CREATOR_ID, action: "revoke" }, OTHER_ID));
    expect(res.status).toBe(403);
  });

  it("returns 409 when revoking a non-verified creator", async () => {
    verificationRecords.set(CREATOR_ID, { ...verificationRecords.get(CREATOR_ID)!, status: "pending" });
    const res = await POST(makePost({ creator_id: CREATOR_ID, action: "revoke" }, ADMIN_ID));
    expect(res.status).toBe(409);
  });
});
