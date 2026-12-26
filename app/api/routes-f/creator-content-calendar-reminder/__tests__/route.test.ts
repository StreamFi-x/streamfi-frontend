import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { GET, POST } from "../route";
import { MAX_REMINDERS_PER_USER, clearReminders } from "../store";

jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));
const mockedVerify = verifySession as jest.Mock;

const URL_ = "http://localhost/api/routes-f/creator-content-calendar-reminder";
const HOUR = 60 * 60 * 1000;

function post(body: unknown) {
  return new NextRequest(URL_, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  clearReminders();
  mockedVerify.mockResolvedValue({ ok: true, userId: "creator-k1" });
});

describe("creator-content-calendar-reminder", () => {
  it("creates a reminder with the default lead time of 60 minutes", async () => {
    const publishAt = new Date(Date.now() + 24 * HOUR).toISOString();
    const res = await POST(
      post({ title: "Launch stream", publish_at: publishAt })
    );
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.remind_minutes_before).toBe(60);
    expect(Date.parse(body.remind_at)).toBe(
      Date.parse(publishAt) - 60 * 60_000
    );
  });

  it("rejects a publish time in the past", async () => {
    const past = new Date(Date.now() - HOUR).toISOString();
    expect((await POST(post({ title: "Old", publish_at: past }))).status).toBe(
      400
    );
  });

  it("rejects a lead time outside 5 to 1440 minutes", async () => {
    const future = new Date(Date.now() + 24 * HOUR).toISOString();
    expect(
      (
        await POST(
          post({ title: "x", publish_at: future, remind_minutes_before: 1 })
        )
      ).status
    ).toBe(400);
  });

  it("returns 409 once the creator has 100 reminders", async () => {
    const future = new Date(Date.now() + 24 * HOUR).toISOString();
    for (let i = 0; i < MAX_REMINDERS_PER_USER; i++) {
      expect(
        (await POST(post({ title: `r${i}`, publish_at: future }))).status
      ).toBe(201);
    }
    expect(
      (await POST(post({ title: "extra", publish_at: future }))).status
    ).toBe(409);
  });

  it("returns 401 without a session", async () => {
    mockedVerify.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });
    expect((await GET(new NextRequest(URL_))).status).toBe(401);
  });
});
