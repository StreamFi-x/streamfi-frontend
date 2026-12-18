import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { GET, POST } from "../route";
import { MAX_ALERTS_PER_USER, clearAlerts } from "../store";

jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));
const mockedVerify = verifySession as jest.Mock;

const URL_ = "http://localhost/api/routes-f/analytics-peak-concurrency-alert";
const STREAM = "44444444-4444-4444-8444-444444444444";

function post(body: unknown) {
  return new NextRequest(URL_, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  clearAlerts();
  mockedVerify.mockResolvedValue({ ok: true, userId: "creator-1" });
});

describe("analytics-peak-concurrency-alert", () => {
  it("creates an alert and returns 201", async () => {
    const res = await POST(post({ stream_id: STREAM, threshold: 500 }));
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body).toMatchObject({ stream_id: STREAM, threshold: 500 });
    expect(typeof body.alert_id).toBe("string");
  });

  it("lists only the caller's alerts", async () => {
    await POST(post({ stream_id: STREAM, threshold: 100 }));
    mockedVerify.mockResolvedValue({ ok: true, userId: "creator-2" });
    await POST(post({ stream_id: STREAM, threshold: 900 }));
    mockedVerify.mockResolvedValue({ ok: true, userId: "creator-1" });
    const res = await GET(new NextRequest(URL_));
    const { alerts } = await res.json();
    expect(alerts).toHaveLength(1);
    expect(alerts[0].threshold).toBe(100);
  });

  it("rejects a threshold below 1 or above 1000000", async () => {
    expect((await POST(post({ stream_id: STREAM, threshold: 0 }))).status).toBe(400);
    expect((await POST(post({ stream_id: STREAM, threshold: 1_000_001 }))).status).toBe(400);
  });

  it("rejects a stream_id that is not a UUID", async () => {
    expect((await POST(post({ stream_id: "abc", threshold: 10 }))).status).toBe(400);
  });

  it("refuses a new alert once the creator is at the limit", async () => {
    for (let i = 0; i < MAX_ALERTS_PER_USER; i++) {
      expect((await POST(post({ stream_id: STREAM, threshold: i + 1 }))).status).toBe(201);
    }
    const res = await POST(post({ stream_id: STREAM, threshold: 999 }));
    expect(res.status).toBe(409);
  });

  it("returns 401 without a session", async () => {
    mockedVerify.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });
    expect((await GET(new NextRequest(URL_))).status).toBe(401);
  });
});
