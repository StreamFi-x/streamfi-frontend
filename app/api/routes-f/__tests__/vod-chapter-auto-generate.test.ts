/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { GET, POST, jobs, vodOwners } from "../vod-chapter-auto-generate/route";

jest.mock("@/lib/auth/verify-session", () => ({
  verifySession: jest.fn().mockImplementation((req: Request) => {
    const userId =
      (req as NextRequest).headers?.get("x-user-id") ??
      "dddddddd-dddd-dddd-dddd-dddddddddddd";
    return Promise.resolve({ ok: true, userId, wallet: null });
  }),
}));

const VOD_ID = "22222222-2222-2222-2222-222222222222";
const OWNER_ID = "dddddddd-dddd-dddd-dddd-dddddddddddd";
const OTHER_ID = "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function makePost(body: unknown, userId = OWNER_ID) {
  return new NextRequest(
    "http://localhost/api/routes-f/vod-chapter-auto-generate",
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-user-id": userId },
      body: JSON.stringify(body),
    }
  );
}

function makeGet(jobId: string) {
  return new NextRequest(
    `http://localhost/api/routes-f/vod-chapter-auto-generate?job_id=${jobId}`
  );
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
describe("POST /api/routes-f/vod-chapter-auto-generate", () => {
  beforeEach(() => { jobs.clear(); vodOwners.clear(); });

  it("enqueues a chapter generation job and returns 202", async () => {
    const res = await POST(makePost({ vod_id: VOD_ID }));
    expect(res.status).toBe(202);
    const data = await res.json();
    expect(data.job_id).toBeDefined();
    expect(data.status).toBe("queued");
    expect(data.vod_id).toBe(VOD_ID);
  });

  it("returns 409 when a job is already queued for the same VOD", async () => {
    await POST(makePost({ vod_id: VOD_ID }));
    const res = await POST(makePost({ vod_id: VOD_ID }));
    expect(res.status).toBe(409);
    const data = await res.json();
    expect(data.job_id).toBeDefined();
  });

  it("allows a new job after first job for a different VOD", async () => {
    const other = "33333333-3333-3333-3333-333333333333";
    await POST(makePost({ vod_id: VOD_ID }));
    const res = await POST(makePost({ vod_id: other }));
    expect(res.status).toBe(202);
  });

  it("returns 403 when another user tries to generate chapters", async () => {
    vodOwners.set(VOD_ID, OWNER_ID);
    const res = await POST(makePost({ vod_id: VOD_ID }, OTHER_ID));
    expect(res.status).toBe(403);
  });

  it("returns 400 for missing vod_id", async () => {
    const res = await POST(makePost({}));
    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid UUID", async () => {
    const res = await POST(makePost({ vod_id: "not-a-uuid" }));
    expect(res.status).toBe(400);
  });
});

describe("GET /api/routes-f/vod-chapter-auto-generate", () => {
  beforeEach(() => { jobs.clear(); vodOwners.clear(); });

  it("returns queued status for a fresh job", async () => {
    const postRes = await POST(makePost({ vod_id: VOD_ID }));
    const { job_id } = await postRes.json();

    const res = await GET(makeGet(job_id));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe("queued");
    expect(data.chapters).toHaveLength(0);
    expect(data.completed_at).toBeNull();
  });

  it("returns done status and chapters after processing delay elapses", async () => {
    const postRes = await POST(makePost({ vod_id: VOD_ID }));
    const { job_id } = await postRes.json();

    // Backdate the job so the resolver sees it as complete
    const job = jobs.get(job_id)!;
    jobs.set(job_id, {
      ...job,
      queued_at: new Date(Date.now() - 10_000).toISOString(),
    });

    const res = await GET(makeGet(job_id));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe("done");
    expect(data.chapters.length).toBeGreaterThan(0);
    expect(data.chapters[0]).toHaveProperty("title");
    expect(data.completed_at).not.toBeNull();
  });

  it("returns 404 for unknown job_id", async () => {
    const res = await GET(makeGet("nonexistent-job"));
    expect(res.status).toBe(404);
  });

  it("returns 400 when job_id query param is missing", async () => {
    const req = new NextRequest(
      "http://localhost/api/routes-f/vod-chapter-auto-generate"
    );
    const res = await GET(req);
    expect(res.status).toBe(400);
  });
});
