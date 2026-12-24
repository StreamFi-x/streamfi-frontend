import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { GET, PUT } from "../route";
import { clearCaptionStyles } from "../store";

jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));
const mockedVerify = verifySession as jest.Mock;

const URL_ = "http://localhost/api/routes-f/viewer-closed-caption-style";

function put(body: unknown) {
  return new NextRequest(URL_, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  clearCaptionStyles();
  mockedVerify.mockResolvedValue({ ok: true, userId: "viewer-2" });
});

describe("viewer-closed-caption-style", () => {
  it("returns the defaults when nothing is stored", async () => {
    const res = await GET(new NextRequest(URL_));
    expect(await res.json()).toEqual({ font_size: "medium", background: "black", text_color: "white" });
  });

  it("merges a partial update into the stored style", async () => {
    await PUT(put({ font_size: "large" }));
    const res = await PUT(put({ text_color: "yellow" }));
    expect(await res.json()).toEqual({ font_size: "large", background: "black", text_color: "yellow" });
  });

  it("rejects a value outside the allowed set", async () => {
    const res = await PUT(put({ font_size: "huge" }));
    expect(res.status).toBe(400);
  });

  it("rejects an empty body", async () => {
    const res = await PUT(put({}));
    expect(res.status).toBe(400);
  });

  it("returns 401 without a session", async () => {
    mockedVerify.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });
    const res = await GET(new NextRequest(URL_));
    expect(res.status).toBe(401);
  });
});
