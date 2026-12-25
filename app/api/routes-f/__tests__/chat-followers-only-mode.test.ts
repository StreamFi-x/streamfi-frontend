/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { GET, PUT, DELETE, configs } from "../chat-followers-only-mode/route";

const CREATOR = "11111111-1111-1111-1111-111111111111";
const OTHER   = "22222222-2222-2222-2222-222222222222";

jest.mock("@/lib/auth/verify-session", () => ({
  verifySession: jest.fn().mockImplementation((req: Request) => {
    const userId = (req as NextRequest).headers?.get("x-user-id") ?? CREATOR;
    return Promise.resolve({ ok: true, userId, wallet: null });
  }),
}));

const makeGet = (creatorId: string) =>
  new NextRequest(`http://localhost/api/routes-f/chat-followers-only-mode?creator_id=${creatorId}`);

const makePut = (body: unknown, userId = CREATOR) =>
  new NextRequest("http://localhost/api/routes-f/chat-followers-only-mode", {
    method: "PUT",
    headers: { "content-type": "application/json", "x-user-id": userId },
    body: JSON.stringify(body),
  });

const makeDelete = (creatorId: string, userId = CREATOR) =>
  new NextRequest(`http://localhost/api/routes-f/chat-followers-only-mode?creator_id=${creatorId}`, {
    method: "DELETE",
    headers: { "x-user-id": userId },
  });

describe("GET", () => {
  beforeEach(() => configs.clear());

  it("returns disabled config when none set", async () => {
    const res = await GET(makeGet(CREATOR));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.config.enabled).toBe(false);
    expect(data.config.min_follow_minutes).toBe(0);
  });

  it("returns existing config", async () => {
    configs.set(CREATOR, { creator_id: CREATOR, enabled: true, min_follow_minutes: 30, updated_at: new Date().toISOString() });
    const data = await (await GET(makeGet(CREATOR))).json();
    expect(data.config.enabled).toBe(true);
    expect(data.config.min_follow_minutes).toBe(30);
  });

  it("returns 400 for invalid UUID", async () => {
    expect((await GET(makeGet("bad-id"))).status).toBe(400);
  });
});

describe("PUT", () => {
  beforeEach(() => configs.clear());

  it("enables followers-only mode", async () => {
    const res = await PUT(makePut({ creator_id: CREATOR, enabled: true, min_follow_minutes: 60 }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.config.enabled).toBe(true);
    expect(data.config.min_follow_minutes).toBe(60);
  });

  it("disables followers-only mode", async () => {
    await PUT(makePut({ creator_id: CREATOR, enabled: true, min_follow_minutes: 0 }));
    const res = await PUT(makePut({ creator_id: CREATOR, enabled: false }));
    expect((await res.json()).config.enabled).toBe(false);
  });

  it("returns 403 when creator_id doesn't match session", async () => {
    expect((await PUT(makePut({ creator_id: OTHER, enabled: true }, CREATOR))).status).toBe(403);
  });

  it("returns 400 for min_follow_minutes exceeding max", async () => {
    expect((await PUT(makePut({ creator_id: CREATOR, enabled: true, min_follow_minutes: 200000 }))).status).toBe(400);
  });
});

describe("DELETE", () => {
  beforeEach(() => configs.clear());

  it("disables an active followers-only mode", async () => {
    configs.set(CREATOR, { creator_id: CREATOR, enabled: true, min_follow_minutes: 10, updated_at: new Date().toISOString() });
    const res = await DELETE(makeDelete(CREATOR));
    expect(res.status).toBe(200);
    expect((await res.json()).config.enabled).toBe(false);
  });

  it("returns 409 when mode is not currently enabled", async () => {
    expect((await DELETE(makeDelete(CREATOR))).status).toBe(409);
  });

  it("returns 403 when creator_id doesn't match session", async () => {
    configs.set(CREATOR, { creator_id: CREATOR, enabled: true, min_follow_minutes: 0, updated_at: new Date().toISOString() });
    expect((await DELETE(makeDelete(CREATOR, OTHER))).status).toBe(403);
  });
});
