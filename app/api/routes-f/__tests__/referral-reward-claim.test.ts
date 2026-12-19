/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { GET, POST, claims, validCodes } from "../referral-reward-claim/route";

const USER_A  = "11111111-1111-1111-1111-111111111111";
const USER_B  = "22222222-2222-2222-2222-222222222222";

jest.mock("@/lib/auth/verify-session", () => ({
  verifySession: jest.fn().mockImplementation((req: Request) => {
    const userId =
      (req as NextRequest).headers?.get("x-user-id") ?? USER_A;
    return Promise.resolve({ ok: true, userId, wallet: null });
  }),
}));

function makeGet(userId: string, sessionUserId = userId) {
  return new NextRequest(
    `http://localhost/api/routes-f/referral-reward-claim?user_id=${userId}`,
    { headers: { "x-user-id": sessionUserId } }
  );
}

function makePost(body: unknown, userId = USER_A) {
  return new NextRequest("http://localhost/api/routes-f/referral-reward-claim", {
    method: "POST",
    headers: { "content-type": "application/json", "x-user-id": userId },
    body: JSON.stringify(body),
  });
}

describe("GET /api/routes-f/referral-reward-claim", () => {
  beforeEach(() => claims.clear());

  it("returns empty list when user has no claims", async () => {
    const res = await GET(makeGet(USER_A));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.claims).toHaveLength(0);
  });

  it("returns claims belonging to the user", async () => {
    claims.set(`${USER_A}::STREAM10`, {
      claim_id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
      user_id: USER_A, referral_code: "STREAM10",
      reward_amount_usdc: 10, status: "pending",
      claimed_at: new Date().toISOString(), paid_at: null,
    });
    const res = await GET(makeGet(USER_A));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.claims).toHaveLength(1);
    expect(data.claims[0].referral_code).toBe("STREAM10");
  });

  it("returns 403 when user_id does not match session", async () => {
    const res = await GET(makeGet(USER_B, USER_A));
    expect(res.status).toBe(403);
  });
});

describe("POST /api/routes-f/referral-reward-claim", () => {
  beforeEach(() => claims.clear());

  it("claims a valid referral code and returns 201", async () => {
    const res = await POST(makePost({ user_id: USER_A, referral_code: "STREAM10" }));
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.claim.referral_code).toBe("STREAM10");
    expect(data.claim.reward_amount_usdc).toBe(10);
    expect(data.claim.status).toBe("pending");
    expect(data.already_claimed).toBe(false);
  });

  it("is idempotent — re-claiming same code returns existing claim with 200", async () => {
    await POST(makePost({ user_id: USER_A, referral_code: "STREAM25" }));
    const res = await POST(makePost({ user_id: USER_A, referral_code: "STREAM25" }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.already_claimed).toBe(true);
    expect(data.claim.reward_amount_usdc).toBe(25);
  });

  it("two different users can claim the same code independently", async () => {
    const r1 = await POST(makePost({ user_id: USER_A, referral_code: "PARTNER50" }, USER_A));
    const r2 = await POST(makePost({ user_id: USER_B, referral_code: "PARTNER50" }, USER_B));
    expect(r1.status).toBe(201);
    expect(r2.status).toBe(201);
  });

  it("returns 404 for an unknown referral code", async () => {
    const res = await POST(makePost({ user_id: USER_A, referral_code: "BOGUS99" }));
    expect(res.status).toBe(404);
  });

  it("returns 403 when user_id does not match session", async () => {
    const res = await POST(makePost({ user_id: USER_B, referral_code: "STREAM10" }, USER_A));
    expect(res.status).toBe(403);
  });

  it("normalises referral_code to uppercase", async () => {
    const res = await POST(makePost({ user_id: USER_A, referral_code: "stream10" }));
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.claim.referral_code).toBe("STREAM10");
  });

  it("returns 400 for missing referral_code", async () => {
    const res = await POST(makePost({ user_id: USER_A }));
    expect(res.status).toBe(400);
  });
});
