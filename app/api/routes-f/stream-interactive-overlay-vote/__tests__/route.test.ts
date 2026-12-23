import { NextRequest } from "next/server";
import { POST } from "../route";
import { overlayStore } from "../seedData";

function makePost(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/routes-f/stream-interactive-overlay-vote", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

describe("POST /api/routes-f/stream-interactive-overlay-vote", () => {
  it("casts a vote on an open overlay", async () => {
    const res = await POST(
      makePost({ overlay_id: "overlay_open_1", choice_index: 1, viewer_id: "viewer_9" })
    );
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body).toEqual({ overlay_id: "overlay_open_1", choice_index: 1, votes: 1 });
    expect(overlayStore.get("overlay_open_1")?.choices[1].votes).toBe(1);
    expect(overlayStore.get("overlay_open_1")?.voters.has("viewer_9")).toBe(true);
  });

  it("returns 404 for an unknown overlay_id", async () => {
    const res = await POST(
      makePost({ overlay_id: "does_not_exist", choice_index: 0, viewer_id: "viewer_1" })
    );
    expect(res.status).toBe(404);
  });

  it("returns 400 when the overlay is closed", async () => {
    const res = await POST(
      makePost({ overlay_id: "overlay_closed_1", choice_index: 0, viewer_id: "viewer_new" })
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("closed");
  });

  it("returns 400 for a negative choice_index", async () => {
    const res = await POST(
      makePost({ overlay_id: "overlay_open_1", choice_index: -1, viewer_id: "viewer_1" })
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 for a choice_index out of range", async () => {
    const res = await POST(
      makePost({ overlay_id: "overlay_open_1", choice_index: 99, viewer_id: "viewer_1" })
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 when choice_index is missing", async () => {
    const res = await POST(makePost({ overlay_id: "overlay_open_1", viewer_id: "viewer_1" }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when viewer_id is missing", async () => {
    const res = await POST(makePost({ overlay_id: "overlay_open_1", choice_index: 0 }));
    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid JSON body", async () => {
    const req = new NextRequest("http://localhost/api/routes-f/stream-interactive-overlay-vote", {
      method: "POST",
      body: "not-json",
      headers: { "Content-Type": "application/json" },
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("returns 409 when the same viewer votes twice", async () => {
    const first = await POST(
      makePost({ overlay_id: "overlay_open_1", choice_index: 0, viewer_id: "viewer_dup" })
    );
    expect(first.status).toBe(200);

    const second = await POST(
      makePost({ overlay_id: "overlay_open_1", choice_index: 1, viewer_id: "viewer_dup" })
    );
    expect(second.status).toBe(409);
  });
});
