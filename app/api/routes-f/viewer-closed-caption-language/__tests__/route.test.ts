import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { GET, PUT } from "../route";
import { clearCaptionLanguages } from "../store";

jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));
const mockedVerify = verifySession as jest.Mock;

const URL_ = "http://localhost/api/routes-f/viewer-closed-caption-language";

function put(body: unknown) {
  return new NextRequest(URL_, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  clearCaptionLanguages();
  mockedVerify.mockResolvedValue({ ok: true, userId: "viewer-3" });
});

describe("viewer-closed-caption-language", () => {
  it("defaults to English with captions on", async () => {
    const res = await GET(new NextRequest(URL_));
    expect(await res.json()).toEqual({ language: "en", enabled: true });
  });

  it("accepts a region-qualified tag and keeps the other field", async () => {
    const res = await PUT(put({ language: "pt-BR" }));
    expect(await res.json()).toEqual({ language: "pt-BR", enabled: true });
  });

  it("turns captions off without changing the language", async () => {
    await PUT(put({ language: "fr" }));
    const res = await PUT(put({ enabled: false }));
    expect(await res.json()).toEqual({ language: "fr", enabled: false });
  });

  it("rejects a malformed language tag", async () => {
    expect((await PUT(put({ language: "english" }))).status).toBe(400);
    expect((await PUT(put({ language: "pt-br" }))).status).toBe(400);
  });

  it("rejects a non-boolean enabled value", async () => {
    expect((await PUT(put({ enabled: "yes" }))).status).toBe(400);
  });

  it("returns 401 without a session", async () => {
    mockedVerify.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });
    expect((await GET(new NextRequest(URL_))).status).toBe(401);
  });
});
