/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { GET, POST, DELETE, titleHistory } from "../stream-title-history/route";

const CREATOR_ID = "dddddddd-dddd-dddd-dddd-dddddddddddd";
const OTHER_ID   = "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee";

jest.mock("@/lib/auth/verify-session", () => ({
  verifySession: jest.fn().mockImplementation((req: Request) => {
    const userId =
      (req as NextRequest).headers?.get("x-user-id") ?? CREATOR_ID;
    return Promise.resolve({ ok: true, userId, wallet: null });
  }),
}));

function makeGet(creatorId: string, limit?: number) {
  const url = limit
    ? `http://localhost/api/routes-f/stream-title-history?creator_id=${creatorId}&limit=${limit}`
    : `http://localhost/api/routes-f/stream-title-history?creator_id=${creatorId}`;
  return new NextRequest(url);
}

function makePost(body: unknown, userId = CREATOR_ID) {
  return new NextRequest("http://localhost/api/routes-f/stream-title-history", {
    method: "POST",
    headers: { "content-type": "application/json", "x-user-id": userId },
    body: JSON.stringify(body),
  });
}

function makeDelete(creatorId: string, entryId: string, userId = CREATOR_ID) {
  return new NextRequest(
    `http://localhost/api/routes-f/stream-title-history?creator_id=${creatorId}&entry_id=${entryId}`,
    { method: "DELETE", headers: { "x-user-id": userId } }
  );
}

describe("GET /api/routes-f/stream-title-history", () => {
  beforeEach(() => titleHistory.clear());

  it("returns empty list when no history exists", async () => {
    const res = await GET(makeGet(CREATOR_ID));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.entries).toHaveLength(0);
  });

  it("returns existing entries newest-first", async () => {
    titleHistory.set(CREATOR_ID, [
      { entry_id: "11111111-1111-1111-1111-111111111111", creator_id: CREATOR_ID, title: "Newest", recorded_at: new Date().toISOString() },
      { entry_id: "22222222-2222-2222-2222-222222222222", creator_id: CREATOR_ID, title: "Oldest", recorded_at: new Date(Date.now() - 10000).toISOString() },
    ]);
    const res = await GET(makeGet(CREATOR_ID));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.entries[0].title).toBe("Newest");
  });

  it("respects limit parameter", async () => {
    const entries = Array.from({ length: 30 }, (_, i) => ({
      entry_id: crypto.randomUUID(),
      creator_id: CREATOR_ID,
      title: `Title ${i}`,
      recorded_at: new Date().toISOString(),
    }));
    titleHistory.set(CREATOR_ID, entries);
    const res = await GET(makeGet(CREATOR_ID, 5));
    const data = await res.json();
    expect(data.entries).toHaveLength(5);
  });

  it("returns 400 for missing creator_id", async () => {
    const req = new NextRequest("http://localhost/api/routes-f/stream-title-history");
    const res = await GET(req);
    expect(res.status).toBe(400);
  });
});

describe("POST /api/routes-f/stream-title-history", () => {
  beforeEach(() => titleHistory.clear());

  it("records a new title and returns 201", async () => {
    const res = await POST(makePost({ creator_id: CREATOR_ID, title: "My First Stream" }));
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.entry.title).toBe("My First Stream");
    expect(data.entry.entry_id).toBeDefined();
  });

  it("prepends new titles so newest is first", async () => {
    await POST(makePost({ creator_id: CREATOR_ID, title: "First" }));
    await POST(makePost({ creator_id: CREATOR_ID, title: "Second" }));
    const res = await GET(makeGet(CREATOR_ID));
    const data = await res.json();
    expect(data.entries[0].title).toBe("Second");
  });

  it("returns 409 for duplicate consecutive title", async () => {
    await POST(makePost({ creator_id: CREATOR_ID, title: "Same Title" }));
    const res = await POST(makePost({ creator_id: CREATOR_ID, title: "Same Title" }));
    expect(res.status).toBe(409);
  });

  it("returns 403 when creator_id does not match session", async () => {
    const res = await POST(makePost({ creator_id: OTHER_ID, title: "Hacked" }, CREATOR_ID));
    expect(res.status).toBe(403);
  });

  it("returns 400 for empty title", async () => {
    const res = await POST(makePost({ creator_id: CREATOR_ID, title: "" }));
    expect(res.status).toBe(400);
  });
});

describe("DELETE /api/routes-f/stream-title-history", () => {
  beforeEach(() => titleHistory.clear());

  it("deletes a specific entry", async () => {
    const postRes = await POST(makePost({ creator_id: CREATOR_ID, title: "Delete Me" }));
    const { entry } = await postRes.json();

    const res = await DELETE(makeDelete(CREATOR_ID, entry.entry_id));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(titleHistory.get(CREATOR_ID)).toHaveLength(0);
  });

  it("returns 404 for unknown entry_id", async () => {
    const res = await DELETE(makeDelete(CREATOR_ID, "ffffffff-ffff-ffff-ffff-ffffffffffff"));
    expect(res.status).toBe(404);
  });

  it("returns 403 when user does not own the history", async () => {
    const postRes = await POST(makePost({ creator_id: CREATOR_ID, title: "My Title" }));
    const { entry } = await postRes.json();
    const res = await DELETE(makeDelete(CREATOR_ID, entry.entry_id, OTHER_ID));
    expect(res.status).toBe(403);
  });
});
