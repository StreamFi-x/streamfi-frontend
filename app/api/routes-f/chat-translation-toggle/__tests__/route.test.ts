/**
 * @jest-environment node
 */
jest.mock("@vercel/postgres", () => ({ sql: jest.fn() }));
jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));

import { sql } from "@vercel/postgres";
import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { GET, POST, DELETE } from "../route";

const mockSql = sql as unknown as jest.Mock;
const mockVerifySession = verifySession as jest.Mock;

function postReq(body: unknown) {
  return new NextRequest("http://localhost/api/routes-f/chat-translation-toggle", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

function deleteReq(body: unknown) {
  return new NextRequest("http://localhost/api/routes-f/chat-translation-toggle", {
    method: "DELETE",
    body: JSON.stringify(body),
  });
}

function getReq(query: string) {
  return new NextRequest(`http://localhost/api/routes-f/chat-translation-toggle${query}`);
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("GET /api/routes-f/chat-translation-toggle", () => {
  it("400 — stream_id query param is required", async () => {
    const res = await GET(getReq(""));
    expect(res.status).toBe(400);
  });

  it("returns disabled/empty config for a stream with no row yet", async () => {
    mockSql.mockResolvedValue({ rows: [] });

    const res = await GET(getReq("?stream_id=stream-1"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ stream_id: "stream-1", enabled: false, target_languages: [] });
  });

  it("returns the stored config for a stream that has one", async () => {
    mockSql.mockResolvedValue({ rows: [{ enabled: true, target_languages: ["es", "fr"] }] });

    const res = await GET(getReq("?stream_id=stream-1"));
    const body = await res.json();
    expect(body).toEqual({ stream_id: "stream-1", enabled: true, target_languages: ["es", "fr"] });
  });
});

describe("POST /api/routes-f/chat-translation-toggle", () => {
  it("401 — requires an authenticated session", async () => {
    mockVerifySession.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });

    const res = await POST(postReq({ stream_id: "stream-1" }));
    expect(res.status).toBe(401);
  });

  it("400 — rejects an unsupported target language", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "creator-1" });

    const res = await POST(postReq({ stream_id: "stream-1", target_languages: ["xx"] }));
    expect(res.status).toBe(400);
    expect(mockSql).not.toHaveBeenCalled();
  });

  it("404 — stream does not exist", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "creator-1" });
    mockSql.mockResolvedValue({ rows: [] });

    const res = await POST(postReq({ stream_id: "stream-missing" }));
    expect(res.status).toBe(404);
  });

  it("403 — a non-owner cannot enable translation for another stream", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "other-creator" });
    mockSql.mockResolvedValue({ rows: [{ creator_id: "stream-owner" }] });

    const res = await POST(postReq({ stream_id: "stream-1" }));
    expect(res.status).toBe(403);
    expect(mockSql).toHaveBeenCalledTimes(1);
  });

  it("defaults to English and enables translation for the owner", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "stream-owner" });
    mockSql
      .mockResolvedValueOnce({ rows: [{ creator_id: "stream-owner" }] })
      .mockResolvedValueOnce({ rows: [] });

    const res = await POST(postReq({ stream_id: "stream-1" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ stream_id: "stream-1", enabled: true, target_languages: ["en"] });
  });

  it("accepts an explicit set of target languages for the owner", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "stream-owner" });
    mockSql
      .mockResolvedValueOnce({ rows: [{ creator_id: "stream-owner" }] })
      .mockResolvedValueOnce({ rows: [] });

    const res = await POST(postReq({ stream_id: "stream-1", target_languages: ["es", "ja"] }));
    const body = await res.json();
    expect(body.target_languages).toEqual(["es", "ja"]);
  });
});

describe("DELETE /api/routes-f/chat-translation-toggle", () => {
  it("403 — a non-owner cannot disable another stream's translation", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "other-creator" });
    mockSql.mockResolvedValue({ rows: [{ creator_id: "stream-owner" }] });

    const res = await DELETE(deleteReq({ stream_id: "stream-1" }));
    expect(res.status).toBe(403);
    expect(mockSql).toHaveBeenCalledTimes(1);
  });

  it("disables translation for the owner", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "stream-owner" });
    mockSql
      .mockResolvedValueOnce({ rows: [{ creator_id: "stream-owner" }] })
      .mockResolvedValueOnce({ rows: [] });

    const res = await DELETE(deleteReq({ stream_id: "stream-1" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ stream_id: "stream-1", enabled: false });
  });
});
