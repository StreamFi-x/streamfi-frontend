/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { GET, POST, DELETE, schedules } from "../chat-slow-mode-schedule/route";

const CREATOR = "33333333-3333-3333-3333-333333333333";
const OTHER   = "44444444-4444-4444-4444-444444444444";

jest.mock("@/lib/auth/verify-session", () => ({
  verifySession: jest.fn().mockImplementation((req: Request) => {
    const userId = (req as NextRequest).headers?.get("x-user-id") ?? CREATOR;
    return Promise.resolve({ ok: true, userId, wallet: null });
  }),
}));

const VALID_WINDOWS = [
  { day: 1, start_time: "18:00", end_time: "22:00", delay_seconds: 30 },
  { day: 5, start_time: "20:00", end_time: "23:00", delay_seconds: 60 },
];

const makeGet = (creatorId: string) =>
  new NextRequest(`http://localhost/api/routes-f/chat-slow-mode-schedule?creator_id=${creatorId}`);

const makePost = (body: unknown, userId = CREATOR) =>
  new NextRequest("http://localhost/api/routes-f/chat-slow-mode-schedule", {
    method: "POST",
    headers: { "content-type": "application/json", "x-user-id": userId },
    body: JSON.stringify(body),
  });

const makeDelete = (creatorId: string, userId = CREATOR) =>
  new NextRequest(`http://localhost/api/routes-f/chat-slow-mode-schedule?creator_id=${creatorId}`, {
    method: "DELETE",
    headers: { "x-user-id": userId },
  });

describe("GET", () => {
  beforeEach(() => schedules.clear());

  it("returns null when no schedule exists", async () => {
    const res = await GET(makeGet(CREATOR));
    expect(res.status).toBe(200);
    expect((await res.json()).schedule).toBeNull();
  });

  it("returns existing schedule", async () => {
    schedules.set(CREATOR, { schedule_id: "s1", creator_id: CREATOR, windows: VALID_WINDOWS, created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    const data = await (await GET(makeGet(CREATOR))).json();
    expect(data.schedule.windows).toHaveLength(2);
  });

  it("returns 400 for invalid UUID", async () => {
    expect((await GET(makeGet("bad"))).status).toBe(400);
  });
});

describe("POST", () => {
  beforeEach(() => schedules.clear());

  it("creates a new schedule and returns 201", async () => {
    const res = await POST(makePost({ creator_id: CREATOR, windows: VALID_WINDOWS }));
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.schedule.windows).toHaveLength(2);
    expect(data.schedule.schedule_id).toBeDefined();
  });

  it("updates existing schedule and returns 200", async () => {
    await POST(makePost({ creator_id: CREATOR, windows: VALID_WINDOWS }));
    const res = await POST(makePost({ creator_id: CREATOR, windows: [VALID_WINDOWS[0]] }));
    expect(res.status).toBe(200);
    expect((await res.json()).schedule.windows).toHaveLength(1);
  });

  it("returns 403 when creator_id doesn't match session", async () => {
    expect((await POST(makePost({ creator_id: OTHER, windows: VALID_WINDOWS }, CREATOR))).status).toBe(403);
  });

  it("returns 400 when windows array is empty", async () => {
    expect((await POST(makePost({ creator_id: CREATOR, windows: [] }))).status).toBe(400);
  });

  it("returns 400 when start_time >= end_time", async () => {
    expect((await POST(makePost({ creator_id: CREATOR, windows: [{ day: 1, start_time: "22:00", end_time: "18:00", delay_seconds: 30 }] }))).status).toBe(400);
  });

  it("returns 400 when delay_seconds exceeds max (1800)", async () => {
    expect((await POST(makePost({ creator_id: CREATOR, windows: [{ day: 1, start_time: "10:00", end_time: "12:00", delay_seconds: 2000 }] }))).status).toBe(400);
  });

  it("returns 400 when day is out of range", async () => {
    expect((await POST(makePost({ creator_id: CREATOR, windows: [{ day: 7, start_time: "10:00", end_time: "12:00", delay_seconds: 30 }] }))).status).toBe(400);
  });
});

describe("DELETE", () => {
  beforeEach(() => schedules.clear());

  it("deletes an existing schedule", async () => {
    await POST(makePost({ creator_id: CREATOR, windows: VALID_WINDOWS }));
    const res = await DELETE(makeDelete(CREATOR));
    expect(res.status).toBe(200);
    expect((await res.json()).success).toBe(true);
    expect(schedules.has(CREATOR)).toBe(false);
  });

  it("returns 404 when no schedule exists", async () => {
    expect((await DELETE(makeDelete(CREATOR))).status).toBe(404);
  });

  it("returns 403 when user doesn't own the schedule", async () => {
    await POST(makePost({ creator_id: CREATOR, windows: VALID_WINDOWS }));
    expect((await DELETE(makeDelete(CREATOR, OTHER))).status).toBe(403);
  });
});
