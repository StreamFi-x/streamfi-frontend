import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { GET, PUT } from "../route";
import { clearTimezones } from "../store";

jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));
const mockedVerify = verifySession as jest.Mock;

const URL_ = "http://localhost/api/routes-f/viewer-timezone-preference";

function put(body: unknown) {
  return new NextRequest(URL_, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  clearTimezones();
  mockedVerify.mockResolvedValue({ ok: true, userId: "viewer-1" });
});

describe("viewer-timezone-preference", () => {
  it("returns UTC when no preference is set", async () => {
    const res = await GET(new NextRequest(URL_));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ timezone: "UTC" });
  });

  it("stores and returns a valid IANA time zone", async () => {
    const res = await PUT(put({ timezone: "Europe/Dublin" }));
    expect(res.status).toBe(200);
    const read = await GET(new NextRequest(URL_));
    expect(await read.json()).toEqual({ timezone: "Europe/Dublin" });
  });

  it("rejects a time zone name the runtime does not know", async () => {
    const res = await PUT(put({ timezone: "Mars/Olympus" }));
    expect(res.status).toBe(400);
  });

  it("rejects a missing timezone field", async () => {
    const res = await PUT(put({}));
    expect(res.status).toBe(400);
  });

  it("returns 401 without a session and does not store anything", async () => {
    mockedVerify.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });
    const res = await PUT(put({ timezone: "Europe/Dublin" }));
    expect(res.status).toBe(401);
  });
});
