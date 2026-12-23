/**
 * @jest-environment node
 */
jest.mock("@vercel/postgres", () => ({ sql: jest.fn() }));
jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));

import { sql } from "@vercel/postgres";
import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { GET, PUT } from "../route";

const mockSql = sql as unknown as jest.Mock;
const mockVerifySession = verifySession as jest.Mock;

function putReq(body: unknown) {
  return new NextRequest("http://localhost/api/routes-f/chat-profanity-severity-config", {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

function getReq(query: string) {
  return new NextRequest(`http://localhost/api/routes-f/chat-profanity-severity-config${query}`);
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("GET /api/routes-f/chat-profanity-severity-config", () => {
  it("400 — stream_id query param is required", async () => {
    const res = await GET(getReq(""));
    expect(res.status).toBe(400);
  });

  it("defaults to medium for a stream with no stored config", async () => {
    mockSql.mockResolvedValue({ rows: [] });

    const res = await GET(getReq("?stream_id=stream-1"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ stream_id: "stream-1", severity: "medium" });
  });

  it("returns the stored severity for a stream that has one", async () => {
    mockSql.mockResolvedValue({ rows: [{ severity: "high" }] });

    const res = await GET(getReq("?stream_id=stream-1"));
    expect(await res.json()).toEqual({ stream_id: "stream-1", severity: "high" });
  });
});

describe("PUT /api/routes-f/chat-profanity-severity-config", () => {
  it("401 — requires an authenticated session", async () => {
    mockVerifySession.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });

    const res = await PUT(putReq({ stream_id: "stream-1", severity: "high" }));
    expect(res.status).toBe(401);
  });

  it("400 — rejects an invalid severity level", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "creator-1" });

    const res = await PUT(putReq({ stream_id: "stream-1", severity: "extreme" }));
    expect(res.status).toBe(400);
    expect(mockSql).not.toHaveBeenCalled();
  });

  it("404 — stream does not exist", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "creator-1" });
    mockSql.mockResolvedValue({ rows: [] });

    const res = await PUT(putReq({ stream_id: "stream-missing", severity: "low" }));
    expect(res.status).toBe(404);
  });

  it("403 — a non-owner cannot change another stream's profanity config", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "other-creator" });
    mockSql.mockResolvedValue({ rows: [{ creator_id: "stream-owner" }] });

    const res = await PUT(putReq({ stream_id: "stream-1", severity: "high" }));
    expect(res.status).toBe(403);
    expect(mockSql).toHaveBeenCalledTimes(1);
  });

  it("sets the severity for the owner", async () => {
    mockVerifySession.mockResolvedValue({ ok: true, userId: "stream-owner" });
    mockSql
      .mockResolvedValueOnce({ rows: [{ creator_id: "stream-owner" }] })
      .mockResolvedValueOnce({ rows: [] });

    const res = await PUT(putReq({ stream_id: "stream-1", severity: "off" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ stream_id: "stream-1", severity: "off" });
  });
});
