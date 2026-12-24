import { NextRequest } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { GET } from "../route";
import { clearGiftBatches, putGiftBatch } from "../store";

jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));
const mockedVerify = verifySession as jest.Mock;

const BATCH = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

function req(query: string) {
  return new NextRequest(`http://localhost/api/routes-f/subscription-gift-batch-status${query}`);
}

beforeEach(() => {
  clearGiftBatches();
  mockedVerify.mockResolvedValue({ ok: true, userId: "sender-1" });
  putGiftBatch({ batchId: BATCH, senderId: "sender-1", status: "processing", total: 10, sent: 4, failed: 1 });
});

describe("GET subscription-gift-batch-status", () => {
  it("returns progress for the sender's batch", async () => {
    const res = await GET(req(`?batch_id=${BATCH}`));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      batch_id: BATCH,
      status: "processing",
      total: 10,
      sent: 4,
      failed: 1,
      remaining: 5,
    });
  });

  it("returns 401 when there is no session", async () => {
    mockedVerify.mockResolvedValue({ ok: false, response: new Response(null, { status: 401 }) });
    const res = await GET(req(`?batch_id=${BATCH}`));
    expect(res.status).toBe(401);
  });

  it("rejects a missing or malformed batch_id with 400", async () => {
    expect((await GET(req(""))).status).toBe(400);
    expect((await GET(req("?batch_id=not-a-uuid"))).status).toBe(400);
  });

  it("returns 404 for an unknown batch", async () => {
    const res = await GET(req(`?batch_id=${OTHER}`));
    expect(res.status).toBe(404);
  });

  it("returns 403 when the caller did not send the batch", async () => {
    mockedVerify.mockResolvedValue({ ok: true, userId: "someone-else" });
    const res = await GET(req(`?batch_id=${BATCH}`));
    expect(res.status).toBe(403);
  });

  it("never reports a negative remaining count", async () => {
    putGiftBatch({ batchId: OTHER, senderId: "sender-1", status: "completed", total: 2, sent: 2, failed: 1 });
    const body = await (await GET(req(`?batch_id=${OTHER}`))).json();
    expect(body.remaining).toBe(0);
  });
});
