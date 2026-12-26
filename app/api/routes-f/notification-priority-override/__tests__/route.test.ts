import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { GET, PUT } from "../route";
import { clearOverrides } from "../store";

jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));
const mockedVerify = verifySession as jest.Mock;

const URL_ = "http://localhost/api/routes-f/notification-priority-override";

function put(body: unknown) {
  return new NextRequest(URL_, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  clearOverrides();
  mockedVerify.mockResolvedValue({ ok: true, userId: "user-n1" });
});

describe("notification-priority-override", () => {
  it("returns no overrides when none are set", async () => {
    const res = await GET(new NextRequest(URL_));
    expect(await res.json()).toEqual({ overrides: {} });
  });

  it("sets an override and keeps earlier ones", async () => {
    await PUT(put({ category: "payment", priority: "high" }));
    const res = await PUT(put({ category: "system", priority: "low" }));
    expect(await res.json()).toEqual({
      overrides: { payment: "high", system: "low" },
    });
  });

  it("rejects an unknown category", async () => {
    expect(
      (await PUT(put({ category: "spam", priority: "high" }))).status
    ).toBe(400);
  });

  it("rejects an unknown priority", async () => {
    expect(
      (await PUT(put({ category: "mention", priority: "urgent" }))).status
    ).toBe(400);
  });

  it("returns 401 without a session", async () => {
    mockedVerify.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });
    expect((await GET(new NextRequest(URL_))).status).toBe(401);
  });
});
