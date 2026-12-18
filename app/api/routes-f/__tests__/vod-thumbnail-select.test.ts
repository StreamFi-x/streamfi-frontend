/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import {
  GET,
  POST,
  thumbnails,
  vodOwners,
} from "../vod-thumbnail-select/route";

jest.mock("@/lib/auth/verify-session", () => ({
  verifySession: jest.fn().mockImplementation((req: Request) => {
    const userId =
      (req as NextRequest).headers?.get("x-user-id") ??
      "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
    return Promise.resolve({ ok: true, userId, wallet: null });
  }),
}));

const TEST_VOD_ID = "11111111-1111-1111-1111-111111111111";
const TEST_USER_ID = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const OTHER_USER_ID = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function makeGet(vodId: string) {
  return new NextRequest(
    `http://localhost/api/routes-f/vod-thumbnail-select?vod_id=${vodId}`
  );
}

function makePost(body: unknown, userId = TEST_USER_ID) {
  return new NextRequest(
    "http://localhost/api/routes-f/vod-thumbnail-select",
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

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
describe("GET /api/routes-f/vod-thumbnail-select", () => {
  beforeEach(() => { thumbnails.clear(); vodOwners.clear(); });

  it("returns 404 when no thumbnail selection exists", async () => {
    const res = await GET(makeGet(TEST_VOD_ID));
    expect(res.status).toBe(404);
  });

  it("returns existing thumbnail selection", async () => {
    thumbnails.set(TEST_VOD_ID, {
      vod_id: TEST_VOD_ID,
      owner_id: TEST_USER_ID,
      source: "auto",
      thumbnail_url: `https://image.mux.com/${TEST_VOD_ID}/thumbnail.webp`,
      updated_at: new Date().toISOString(),
    });
    const res = await GET(makeGet(TEST_VOD_ID));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.thumbnail.vod_id).toBe(TEST_VOD_ID);
    expect(data.thumbnail.source).toBe("auto");
  });

  it("returns 400 for invalid UUID", async () => {
    const res = await GET(makeGet("not-a-uuid"));
    expect(res.status).toBe(400);
  });
});

describe("POST /api/routes-f/vod-thumbnail-select", () => {
  beforeEach(() => { thumbnails.clear(); vodOwners.clear(); });

  it("sets an auto thumbnail", async () => {
    const res = await POST(makePost({ vod_id: TEST_VOD_ID, source: "auto" }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.thumbnail.source).toBe("auto");
    expect(data.thumbnail.thumbnail_url).toContain(TEST_VOD_ID);
  });

  it("sets a frame thumbnail with timestamp", async () => {
    const res = await POST(
      makePost({ vod_id: TEST_VOD_ID, source: "frame", timestamp_seconds: 45 })
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.thumbnail.source).toBe("frame");
    expect(data.thumbnail.timestamp_seconds).toBe(45);
    expect(data.thumbnail.thumbnail_url).toContain("time=45");
  });

  it("returns 400 when source is frame but timestamp_seconds is missing", async () => {
    const res = await POST(makePost({ vod_id: TEST_VOD_ID, source: "frame" }));
    expect(res.status).toBe(400);
  });

  it("returns 403 when another user tries to change the thumbnail", async () => {
    vodOwners.set(TEST_VOD_ID, TEST_USER_ID);
    const res = await POST(
      makePost({ vod_id: TEST_VOD_ID, source: "auto" }, OTHER_USER_ID)
    );
    expect(res.status).toBe(403);
  });

  it("allows owner to update thumbnail multiple times", async () => {
    await POST(makePost({ vod_id: TEST_VOD_ID, source: "auto" }));
    const res = await POST(
      makePost({ vod_id: TEST_VOD_ID, source: "frame", timestamp_seconds: 120 })
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.thumbnail.source).toBe("frame");
  });

  it("returns 400 for invalid source value", async () => {
    const res = await POST(makePost({ vod_id: TEST_VOD_ID, source: "unknown" }));
    expect(res.status).toBe(400);
  });

  it("returns 400 for missing vod_id", async () => {
    const res = await POST(makePost({ source: "auto" }));
    expect(res.status).toBe(400);
  });
});
