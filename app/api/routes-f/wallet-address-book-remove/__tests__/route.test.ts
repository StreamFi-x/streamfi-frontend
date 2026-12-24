/**
 * @jest-environment node
 */
jest.mock("@/lib/auth/verify-session", () => ({
  verifySession: jest.fn(),
}));

import { NextRequest } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { DELETE } from "../route";
import { addressBookStore } from "../seedData";

const verifySessionMock = verifySession as jest.Mock;

function makeRequest(body?: unknown): NextRequest {
  return new NextRequest("http://localhost/api/routes-f/wallet-address-book-remove", {
    method: "DELETE",
    ...(body !== undefined
      ? { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }
      : {}),
  });
}

function mockSession(userId: string) {
  verifySessionMock.mockResolvedValue({
    ok: true,
    userId,
    wallet: null,
    privyId: "did:privy:abc",
    username: "creator",
    email: "creator@example.com",
  });
}

describe("DELETE /api/routes-f/wallet-address-book-remove", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    addressBookStore.clear();
    addressBookStore.set("entry_seeded_1", {
      entry_id: "entry_seeded_1",
      owner_id: "user_seeded_1",
      label: "Main wallet",
      address: "GABCXYZSEEDEDADDRESS0000000000000000000000000000",
      created_at: new Date("2026-01-01T00:00:00Z").toISOString(),
    });
  });

  it("returns 401 for unauthenticated requests", async () => {
    verifySessionMock.mockResolvedValue({
      ok: false,
      response: new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    });

    const res = await DELETE(makeRequest({ entry_id: "entry_seeded_1" }));

    expect(res.status).toBe(401);
  });

  it("removes the entry when the caller is the owner", async () => {
    mockSession("user_seeded_1");

    const res = await DELETE(makeRequest({ entry_id: "entry_seeded_1" }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.removed.entry_id).toBe("entry_seeded_1");
    expect(addressBookStore.has("entry_seeded_1")).toBe(false);
  });

  it("returns 403 when the caller does not own the entry", async () => {
    mockSession("some-other-user");

    const res = await DELETE(makeRequest({ entry_id: "entry_seeded_1" }));

    expect(res.status).toBe(403);
    expect(addressBookStore.has("entry_seeded_1")).toBe(true);
  });

  it("returns 404 for an unknown entry_id", async () => {
    mockSession("user_seeded_1");

    const res = await DELETE(makeRequest({ entry_id: "does-not-exist" }));

    expect(res.status).toBe(404);
  });

  it("returns 400 when entry_id is missing", async () => {
    mockSession("user_seeded_1");

    const res = await DELETE(makeRequest({}));

    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid JSON body", async () => {
    mockSession("user_seeded_1");
    const req = new NextRequest("http://localhost/api/routes-f/wallet-address-book-remove", {
      method: "DELETE",
      body: "not-json",
      headers: { "Content-Type": "application/json" },
    });

    const res = await DELETE(req);

    expect(res.status).toBe(400);
  });
});
