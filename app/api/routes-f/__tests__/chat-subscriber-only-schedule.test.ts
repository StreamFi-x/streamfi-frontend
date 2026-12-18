/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import {
  GET,
  POST,
  DELETE,
  schedules,
} from "../chat-subscriber-only-schedule/route";

jest.mock("@/lib/auth/verify-session", () => ({
  verifySession: jest.fn().mockImplementation((req: Request) => {
    const userId =
      (req as NextRequest).headers?.get("x-user-id") ??
      "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
    return Promise.resolve({ ok: true, userId, wallet: null });
  }),
}));

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const CREATOR_ID = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const OTHER_ID   = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

const VALID_WINDOWS = [
  { day: 1, start_time: "18:00", end_time: "22:00" },
  { day: 5, start_time: "20:00", end_time: "23:59" },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function makeGet(creatorId: string) {
  return new NextRequest(
    `http://localhost/api/routes-f/chat-subscriber-only-schedule?creator_id=${creatorId}`
  );
}

function makePost(body: unknown, userId = CREATOR_ID) {
  return new NextRequest(
    "http://localhost/api/routes-f/chat-subscriber-only-schedule",
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-user-id": userId,
      },
      body: JSON.stringify(body),
    }
  );
}

function makeDelete(creatorId: string, userId = CREATOR_ID) {
  return new NextRequest(
    `http://localhost/api/routes-f/chat-subscriber-only-schedule?creator_id=${creatorId}`,
    {
      method: "DELETE",
      headers: { "x-user-id": userId },
    }
  );
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
describe("GET /api/routes-f/chat-subscriber-only-schedule", () => {
  beforeEach(() => schedules.clear());

  it("returns null schedule when none exists", async () => {
    const res = await GET(makeGet(CREATOR_ID));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.schedule).toBeNull();
  });

  it("returns existing schedule", async () => {
    schedules.set(CREATOR_ID, {
      schedule_id: "cccccccc-cccc-cccc-cccc-cccccccccccc",
      creator_id: CREATOR_ID,
      windows: VALID_WINDOWS,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    const res = await GET(makeGet(CREATOR_ID));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.schedule.creator_id).toBe(CREATOR_ID);
    expect(data.schedule.windows).toHaveLength(2);
  });

  it("returns 400 when creator_id is missing", async () => {
    const req = new NextRequest(
      "http://localhost/api/routes-f/chat-subscriber-only-schedule"
    );
    const res = await GET(req);
    expect(res.status).toBe(400);
  });

  it("returns 400 when creator_id is not a valid UUID", async () => {
    const res = await GET(makeGet("not-a-uuid"));
    expect(res.status).toBe(400);
  });
});

describe("POST /api/routes-f/chat-subscriber-only-schedule", () => {
  beforeEach(() => schedules.clear());

  it("creates a new schedule and returns 201", async () => {
    const res = await POST(
      makePost({ creator_id: CREATOR_ID, windows: VALID_WINDOWS })
    );
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.schedule.creator_id).toBe(CREATOR_ID);
    expect(data.schedule.windows).toHaveLength(2);
    expect(data.schedule.schedule_id).toBeDefined();
  });

  it("updates an existing schedule and returns 200", async () => {
    await POST(makePost({ creator_id: CREATOR_ID, windows: VALID_WINDOWS }));
    const newWindows = [{ day: 3, start_time: "10:00", end_time: "12:00" }];
    const res = await POST(
      makePost({ creator_id: CREATOR_ID, windows: newWindows })
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.schedule.windows).toHaveLength(1);
  });

  it("returns 403 when creator_id does not match session user", async () => {
    const res = await POST(
      makePost({ creator_id: OTHER_ID, windows: VALID_WINDOWS }, CREATOR_ID)
    );
    expect(res.status).toBe(403);
  });

  it("returns 400 when windows array is empty", async () => {
    const res = await POST(
      makePost({ creator_id: CREATOR_ID, windows: [] })
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 when start_time >= end_time", async () => {
    const res = await POST(
      makePost({
        creator_id: CREATOR_ID,
        windows: [{ day: 1, start_time: "22:00", end_time: "18:00" }],
      })
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 when day is out of range", async () => {
    const res = await POST(
      makePost({
        creator_id: CREATOR_ID,
        windows: [{ day: 7, start_time: "10:00", end_time: "12:00" }],
      })
    );
    expect(res.status).toBe(400);
  });
});

describe("DELETE /api/routes-f/chat-subscriber-only-schedule", () => {
  beforeEach(() => schedules.clear());

  it("deletes an existing schedule", async () => {
    schedules.set(CREATOR_ID, {
      schedule_id: "cccccccc-cccc-cccc-cccc-cccccccccccc",
      creator_id: CREATOR_ID,
      windows: VALID_WINDOWS,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    const res = await DELETE(makeDelete(CREATOR_ID));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(schedules.has(CREATOR_ID)).toBe(false);
  });

  it("returns 404 when no schedule exists", async () => {
    const res = await DELETE(makeDelete(CREATOR_ID));
    expect(res.status).toBe(404);
  });

  it("returns 403 when user does not own the schedule", async () => {
    schedules.set(CREATOR_ID, {
      schedule_id: "cccccccc-cccc-cccc-cccc-cccccccccccc",
      creator_id: CREATOR_ID,
      windows: VALID_WINDOWS,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    const res = await DELETE(makeDelete(CREATOR_ID, OTHER_ID));
    expect(res.status).toBe(403);
  });
});
