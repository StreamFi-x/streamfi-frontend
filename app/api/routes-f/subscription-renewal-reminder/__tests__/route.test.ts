import { NextRequest } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { POST } from "../route";
import { clearSubscriptionStore, listReminders, putSubscription } from "../store";

jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));
const mockedVerify = verifySession as jest.Mock;

const SUB = "33333333-3333-4333-8333-333333333333";
const DAY = 24 * 60 * 60 * 1000;

function post(body: unknown) {
  return new NextRequest("http://localhost/api/routes-f/subscription-renewal-reminder", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  clearSubscriptionStore();
  mockedVerify.mockResolvedValue({ ok: true, userId: "subscriber-1" });
  putSubscription({ subscriptionId: SUB, subscriberId: "subscriber-1", expiresAt: new Date(Date.now() + 10 * DAY) });
});

describe("POST subscription-renewal-reminder", () => {
  it("schedules a reminder 3 days before expiry by default", async () => {
    const res = await POST(post({ subscription_id: SUB }));
    expect(res.status).toBe(202);
    const body = await res.json();
    expect(typeof body.reminder_id).toBe("string");
    const sendAt = new Date(body.send_at).getTime();
    expect(sendAt).toBeGreaterThan(Date.now() + 6 * DAY);
    expect(sendAt).toBeLessThan(Date.now() + 8 * DAY);
    expect(listReminders()).toHaveLength(1);
  });

  it("honours days_before", async () => {
    const res = await POST(post({ subscription_id: SUB, days_before: 7 }));
    const body = await res.json();
    expect(new Date(body.send_at).getTime()).toBeLessThan(Date.now() + 4 * DAY);
  });

  it("returns 401 without a session", async () => {
    mockedVerify.mockResolvedValue({ ok: false, response: new Response(null, { status: 401 }) });
    expect((await POST(post({ subscription_id: SUB }))).status).toBe(401);
  });

  it("returns 400 for a bad id, a bad days_before, or invalid JSON", async () => {
    expect((await POST(post({ subscription_id: "nope" }))).status).toBe(400);
    expect((await POST(post({ subscription_id: SUB, days_before: 0 }))).status).toBe(400);
    expect((await POST(post({ subscription_id: SUB, days_before: 31 }))).status).toBe(400);
    expect((await POST(post({ subscription_id: SUB, days_before: 2.5 }))).status).toBe(400);
    const bad = new NextRequest("http://localhost/api/routes-f/subscription-renewal-reminder", {
      method: "POST",
      body: "{not json",
    });
    expect((await POST(bad)).status).toBe(400);
  });

  it("returns 404 for an unknown subscription", async () => {
    const res = await POST(post({ subscription_id: "44444444-4444-4444-8444-444444444444" }));
    expect(res.status).toBe(404);
  });

  it("returns 403 when the caller is not the subscriber", async () => {
    mockedVerify.mockResolvedValue({ ok: true, userId: "someone-else" });
    expect((await POST(post({ subscription_id: SUB }))).status).toBe(403);
    expect(listReminders()).toHaveLength(0);
  });

  it("returns 409 when the reminder time has already passed", async () => {
    putSubscription({ subscriptionId: SUB, subscriberId: "subscriber-1", expiresAt: new Date(Date.now() + DAY) });
    const res = await POST(post({ subscription_id: SUB, days_before: 3 }));
    expect(res.status).toBe(409);
    expect(listReminders()).toHaveLength(0);
  });
});
