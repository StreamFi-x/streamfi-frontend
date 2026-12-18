/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { GET, POST, DELETE, pauseRecords } from "../subscription-pause/route";
import { subscriptions } from "../subscriptions/route";

jest.mock("@/lib/auth/verify-session", () => ({
  verifySession: jest.fn().mockImplementation((req: Request) => {
    const userId =
      (req as NextRequest).headers?.get("x-user-id") ?? SUBSCRIBER_ID;
    return Promise.resolve({ ok: true, userId, wallet: null });
  }),
}));

// ---------------------------------------------------------------------------
// Constants — all valid UUIDs
// ---------------------------------------------------------------------------
const SUB_ID       = "11111111-1111-1111-1111-111111111111";
const SUBSCRIBER_ID = "22222222-2222-2222-2222-222222222222";
const CREATOR_ID   = "33333333-3333-3333-3333-333333333333";
const OTHER_ID     = "44444444-4444-4444-4444-444444444444";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function seedSub(overrides: Record<string, unknown> = {}) {
  subscriptions.set(SUB_ID, {
    subscription_id: SUB_ID,
    subscriber_id: SUBSCRIBER_ID,
    creator_id: CREATOR_ID,
    tier_id: "basic",
    payment_tx_hash: "hash-pause-test",
    asset: "USDC",
    started_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    status: "active",
    renewal_count: 0,
    ...overrides,
  });
}

function makeGet(subId: string, userId = SUBSCRIBER_ID) {
  return new NextRequest(
    `http://localhost/api/routes-f/subscription-pause?subscription_id=${subId}`,
    { headers: { "x-user-id": userId } }
  );
}

function makePost(body: unknown, userId = SUBSCRIBER_ID) {
  return new NextRequest(
    "http://localhost/api/routes-f/subscription-pause",
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-user-id": userId },
      body: JSON.stringify(body),
    }
  );
}

function makeDelete(subId: string, userId = SUBSCRIBER_ID) {
  return new NextRequest(
    `http://localhost/api/routes-f/subscription-pause?subscription_id=${subId}`,
    { method: "DELETE", headers: { "x-user-id": userId } }
  );
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
describe("GET /api/routes-f/subscription-pause", () => {
  beforeEach(() => { subscriptions.clear(); pauseRecords.clear(); seedSub(); });

  it("returns null pause when subscription is not paused", async () => {
    const res = await GET(makeGet(SUB_ID));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.pause).toBeNull();
  });

  it("returns existing pause record", async () => {
    pauseRecords.set(SUB_ID, {
      subscription_id: SUB_ID,
      paused_at: new Date().toISOString(),
      pause_until: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    });
    const res = await GET(makeGet(SUB_ID));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.pause).not.toBeNull();
    expect(data.pause.subscription_id).toBe(SUB_ID);
  });

  it("returns 404 for unknown subscription", async () => {
    const res = await GET(makeGet("99999999-9999-9999-9999-999999999999"));
    expect(res.status).toBe(404);
  });

  it("returns 403 when user is not the subscriber", async () => {
    const res = await GET(makeGet(SUB_ID, OTHER_ID));
    expect(res.status).toBe(403);
  });
});

describe("POST /api/routes-f/subscription-pause", () => {
  beforeEach(() => { subscriptions.clear(); pauseRecords.clear(); seedSub(); });

  it("pauses a subscription with a default window", async () => {
    const res = await POST(makePost({ subscription_id: SUB_ID }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.pause_until).toBeDefined();
  });

  it("pauses a subscription with explicit pause_until", async () => {
    const until = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const res = await POST(makePost({ subscription_id: SUB_ID, pause_until: until }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.pause_until).toBe(until);
  });

  it("returns 403 when non-subscriber tries to pause", async () => {
    const res = await POST(makePost({ subscription_id: SUB_ID }, OTHER_ID));
    expect(res.status).toBe(403);
  });

  it("returns 409 when trying to pause a cancelled subscription", async () => {
    subscriptions.clear();
    seedSub({ status: "cancelled" });
    const res = await POST(makePost({ subscription_id: SUB_ID }));
    expect(res.status).toBe(409);
  });

  it("returns 400 when pause_until exceeds 90 days", async () => {
    const tooFar = new Date(Date.now() + 91 * 24 * 60 * 60 * 1000).toISOString();
    const res = await POST(makePost({ subscription_id: SUB_ID, pause_until: tooFar }));
    expect(res.status).toBe(400);
  });

  it("returns 404 for unknown subscription", async () => {
    const res = await POST(makePost({ subscription_id: "00000000-0000-0000-0000-000000000000" }));
    expect(res.status).toBe(404);
  });
});

describe("DELETE /api/routes-f/subscription-pause (resume)", () => {
  beforeEach(() => { subscriptions.clear(); pauseRecords.clear(); seedSub(); });

  it("resumes a paused subscription", async () => {
    pauseRecords.set(SUB_ID, {
      subscription_id: SUB_ID,
      paused_at: new Date().toISOString(),
      pause_until: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString(),
    });
    const res = await DELETE(makeDelete(SUB_ID));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe("resumed");
    expect(pauseRecords.has(SUB_ID)).toBe(false);
  });

  it("returns 409 when subscription is not paused", async () => {
    const res = await DELETE(makeDelete(SUB_ID));
    expect(res.status).toBe(409);
  });

  it("returns 403 when non-subscriber tries to resume", async () => {
    pauseRecords.set(SUB_ID, {
      subscription_id: SUB_ID,
      paused_at: new Date().toISOString(),
      pause_until: null,
    });
    const res = await DELETE(makeDelete(SUB_ID, OTHER_ID));
    expect(res.status).toBe(403);
  });
});
