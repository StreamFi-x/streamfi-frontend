/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { GET, POST, fraudChecks, adminUsers } from "../referral-fraud-check/route";

const ADMIN_ID   = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const REFERRER_A = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const REFEREE_B  = "cccccccc-cccc-cccc-cccc-cccccccccccc";
const NON_ADMIN  = "dddddddd-dddd-dddd-dddd-dddddddddddd";

jest.mock("@/lib/auth/verify-session", () => ({
  verifySession: jest.fn().mockImplementation((req: Request) => {
    const userId =
      (req as NextRequest).headers?.get("x-user-id") ?? ADMIN_ID;
    return Promise.resolve({ ok: true, userId, wallet: null });
  }),
}));

function makeGet(referrerId: string, userId = ADMIN_ID) {
  return new NextRequest(
    `http://localhost/api/routes-f/referral-fraud-check?referrer_id=${referrerId}`,
    { headers: { "x-user-id": userId } }
  );
}

function makePost(body: unknown, userId = ADMIN_ID) {
  return new NextRequest("http://localhost/api/routes-f/referral-fraud-check", {
    method: "POST",
    headers: { "content-type": "application/json", "x-user-id": userId },
    body: JSON.stringify(body),
  });
}

describe("POST /api/routes-f/referral-fraud-check", () => {
  beforeEach(() => { fraudChecks.clear(); adminUsers.clear(); adminUsers.add(ADMIN_ID); });

  it("returns low risk / allow verdict for a clean referral", async () => {
    const res = await POST(makePost({
      referrer_id: REFERRER_A,
      referee_id: REFEREE_B,
      referral_code: "STREAM10",
    }));
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.check.risk_level).toBe("low");
    expect(data.check.verdict).toBe("allow");
    expect(data.check.flags).toHaveLength(0);
  });

  it("flags self-referral as medium risk / review", async () => {
    const res = await POST(makePost({
      referrer_id: REFERRER_A,
      referee_id: REFERRER_A,
      referral_code: "STREAM10",
    }));
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.check.flags).toContain("self_referral");
    expect(data.check.risk_level).toBe("medium");
    expect(data.check.verdict).toBe("review");
  });

  it("flags velocity breach after 5 rapid referrals from same referrer", async () => {
    for (let i = 0; i < 5; i++) {
      await POST(makePost({
        referrer_id: REFERRER_A,
        referee_id: crypto.randomUUID(),
        referral_code: "STREAM10",
      }));
    }
    const res = await POST(makePost({
      referrer_id: REFERRER_A,
      referee_id: crypto.randomUUID(),
      referral_code: "STREAM10",
    }));
    const data = await res.json();
    expect(data.check.flags).toContain("velocity_breach");
  });

  it("returns 403 for non-admin caller", async () => {
    const res = await POST(makePost({
      referrer_id: REFERRER_A,
      referee_id: REFEREE_B,
      referral_code: "STREAM10",
    }, NON_ADMIN));
    expect(res.status).toBe(403);
  });

  it("returns 400 for missing referee_id", async () => {
    const res = await POST(makePost({
      referrer_id: REFERRER_A,
      referral_code: "STREAM10",
    }));
    expect(res.status).toBe(400);
  });

  it("stores ip_address when provided", async () => {
    const res = await POST(makePost({
      referrer_id: REFERRER_A,
      referee_id: REFEREE_B,
      referral_code: "STREAM10",
      ip_address: "1.2.3.4",
    }));
    const data = await res.json();
    expect(data.check.ip_address).toBe("1.2.3.4");
  });
});

describe("GET /api/routes-f/referral-fraud-check", () => {
  beforeEach(() => { fraudChecks.clear(); adminUsers.clear(); adminUsers.add(ADMIN_ID); });

  it("returns all checks for a referrer", async () => {
    await POST(makePost({ referrer_id: REFERRER_A, referee_id: REFEREE_B, referral_code: "X" }));
    await POST(makePost({ referrer_id: REFERRER_A, referee_id: crypto.randomUUID(), referral_code: "Y" }));
    const res = await GET(makeGet(REFERRER_A));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.checks).toHaveLength(2);
    expect(data.referrer_id).toBe(REFERRER_A);
  });

  it("returns empty list when no checks exist for referrer", async () => {
    const res = await GET(makeGet(REFERRER_A));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.checks).toHaveLength(0);
  });

  it("returns 403 for non-admin", async () => {
    const res = await GET(makeGet(REFERRER_A, NON_ADMIN));
    expect(res.status).toBe(403);
  });

  it("returns 400 for invalid UUID", async () => {
    const res = await GET(makeGet("not-a-uuid"));
    expect(res.status).toBe(400);
  });
});
