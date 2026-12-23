/**
 * @jest-environment node
 */
jest.mock("@/lib/auth/verify-session", () => ({
  verifySession: jest.fn(),
}));

import { NextRequest } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { GET, POST } from "../route";
import { resetStore, MAX_RETRY_ATTEMPTS } from "../store";
import { subscriptions } from "@/app/api/routes-f/subscriptions/route";

const verifySessionMock = verifySession as jest.Mock;
const SUBSCRIBER_ID = "11111111-1111-1111-1111-111111111111";
const SUBSCRIPTION_ID = "22222222-2222-2222-2222-222222222222";

function makeGet(query: string) {
  return new NextRequest(`http://localhost/api/routes-f/subscription-failed-payment-retry${query}`);
}

function makePost(body: unknown) {
  return new NextRequest("http://localhost/api/routes-f/subscription-failed-payment-retry", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function mockSession(userId = SUBSCRIBER_ID) {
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

describe("routes-f subscription-failed-payment-retry", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetStore();
    subscriptions.clear();
    subscriptions.set(SUBSCRIPTION_ID, {
      subscription_id: SUBSCRIPTION_ID,
      subscriber_id: SUBSCRIBER_ID,
      creator_id: "creator_1",
      tier_id: "basic",
      payment_tx_hash: "tx_1",
      asset: "XLM",
      started_at: new Date().toISOString(),
      expires_at: new Date().toISOString(),
      status: "active",
      renewal_count: 0,
    });
  });

  describe("GET", () => {
    it("returns 401 for unauthenticated requests", async () => {
      mockUnauthenticated();
      const res = await GET(makeGet(`?subscription_id=${SUBSCRIPTION_ID}`));
      expect(res.status).toBe(401);
    });

    it("returns 400 when subscription_id is missing", async () => {
      mockSession();
      const res = await GET(makeGet(""));
      expect(res.status).toBe(400);
    });

    it("returns 404 for an unknown subscription", async () => {
      mockSession();
      const res = await GET(makeGet("?subscription_id=does-not-exist"));
      expect(res.status).toBe(404);
    });

    it("returns 403 when the caller does not own the subscription", async () => {
      mockSession("someone-else");
      const res = await GET(makeGet(`?subscription_id=${SUBSCRIPTION_ID}`));
      expect(res.status).toBe(403);
    });

    it("returns a zeroed state when no retry has been recorded", async () => {
      mockSession();
      const res = await GET(makeGet(`?subscription_id=${SUBSCRIPTION_ID}`));
      const body = await res.json();
      expect(res.status).toBe(200);
      expect(body.attempts).toBe(0);
      expect(body.exhausted).toBe(false);
    });
  });

  describe("POST", () => {
    it("returns 401 for unauthenticated requests", async () => {
      mockUnauthenticated();
      const res = await POST(makePost({ subscription_id: SUBSCRIPTION_ID }));
      expect(res.status).toBe(401);
    });

    it("returns 400 for a missing subscription_id", async () => {
      mockSession();
      const res = await POST(makePost({}));
      expect(res.status).toBe(400);
    });

    it("returns 404 for an unknown subscription", async () => {
      mockSession();
      const res = await POST(makePost({ subscription_id: "does-not-exist" }));
      expect(res.status).toBe(404);
    });

    it("returns 403 when the caller does not own the subscription", async () => {
      mockSession("someone-else");
      const res = await POST(makePost({ subscription_id: SUBSCRIPTION_ID }));
      expect(res.status).toBe(403);
    });

    it("records an attempt with a scheduled next retry", async () => {
      mockSession();
      const res = await POST(makePost({ subscription_id: SUBSCRIPTION_ID }));
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body.attempts).toBe(1);
      expect(body.exhausted).toBe(false);
      expect(body.next_retry_at).not.toBeNull();
    });

    it("exhausts retries after MAX_RETRY_ATTEMPTS and rejects further attempts", async () => {
      mockSession();
      for (let i = 0; i < MAX_RETRY_ATTEMPTS; i++) {
        await POST(makePost({ subscription_id: SUBSCRIPTION_ID }));
      }

      const finalState = await GET(makeGet(`?subscription_id=${SUBSCRIPTION_ID}`));
      const finalBody = await finalState.json();
      expect(finalBody.exhausted).toBe(true);
      expect(finalBody.next_retry_at).toBeNull();

      const res = await POST(makePost({ subscription_id: SUBSCRIPTION_ID }));
      expect(res.status).toBe(400);
    });
  });
});
