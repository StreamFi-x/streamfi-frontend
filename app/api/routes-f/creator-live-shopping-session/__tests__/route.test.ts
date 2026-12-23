import { NextRequest } from "next/server";
import { POST, GET, DELETE } from "../route";
import { sessionsByStream } from "../seedData";

function makeRequest(
  method: "POST" | "GET" | "DELETE",
  body?: unknown,
  url = "http://localhost/api/routes-f/creator-live-shopping-session"
): NextRequest {
  return new NextRequest(url, {
    method,
    ...(body !== undefined
      ? { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }
      : {}),
  });
}

describe("POST /api/routes-f/creator-live-shopping-session", () => {
  it("starts a new session for a stream with no active session", async () => {
    const res = await POST(
      makeRequest("POST", {
        creator_id: "creator_42",
        stream_id: "stream_new_1",
        title: "Spring drop",
      })
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      creator_id: "creator_42",
      stream_id: "stream_new_1",
      title: "Spring drop",
      status: "active",
    });
    expect(typeof body.session_id).toBe("string");
    expect(typeof body.created_at).toBe("string");
  });

  it("returns 409 when the stream already has an active session", async () => {
    const stream_id = "stream_conflict_1";
    await POST(
      makeRequest("POST", { creator_id: "creator_1", stream_id, title: "First" })
    );
    const res = await POST(
      makeRequest("POST", { creator_id: "creator_1", stream_id, title: "Second" })
    );
    expect(res.status).toBe(409);
  });

  it("allows starting a new session once the previous one has ended", async () => {
    const stream_id = "stream_restart_1";
    await POST(
      makeRequest("POST", { creator_id: "creator_1", stream_id, title: "First" })
    );
    await DELETE(makeRequest("DELETE", { creator_id: "creator_1", stream_id }));

    const res = await POST(
      makeRequest("POST", { creator_id: "creator_1", stream_id, title: "Second" })
    );
    expect(res.status).toBe(200);
  });

  it("returns 400 when creator_id is missing", async () => {
    const res = await POST(
      makeRequest("POST", { stream_id: "stream_x", title: "Title" })
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid JSON body", async () => {
    const req = new NextRequest(
      "http://localhost/api/routes-f/creator-live-shopping-session",
      { method: "POST", body: "not-json", headers: { "Content-Type": "application/json" } }
    );
    const res = await POST(req);
    expect(res.status).toBe(400);
  });
});

describe("GET /api/routes-f/creator-live-shopping-session", () => {
  it("returns the active session for a stream", async () => {
    const stream_id = "stream_get_1";
    await POST(
      makeRequest("POST", { creator_id: "creator_1", stream_id, title: "Title" })
    );

    const res = await GET(
      makeRequest(
        "GET",
        undefined,
        `http://localhost/api/routes-f/creator-live-shopping-session?stream_id=${stream_id}`
      )
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.stream_id).toBe(stream_id);
    expect(body.status).toBe("active");
  });

  it("returns 404 when the stream has no active session", async () => {
    const res = await GET(
      makeRequest(
        "GET",
        undefined,
        "http://localhost/api/routes-f/creator-live-shopping-session?stream_id=stream_ended_example"
      )
    );
    expect(res.status).toBe(404);
  });

  it("returns 400 when stream_id query param is missing", async () => {
    const res = await GET(
      makeRequest("GET", undefined, "http://localhost/api/routes-f/creator-live-shopping-session")
    );
    expect(res.status).toBe(400);
  });
});

describe("DELETE /api/routes-f/creator-live-shopping-session", () => {
  it("ends the active session when the owning creator requests it", async () => {
    const stream_id = "stream_end_1";
    await POST(
      makeRequest("POST", { creator_id: "creator_owner", stream_id, title: "Title" })
    );

    const res = await DELETE(
      makeRequest("DELETE", { creator_id: "creator_owner", stream_id })
    );
    expect(res.status).toBe(200);
    expect(sessionsByStream.get(stream_id)?.status).toBe("ended");
  });

  it("returns 403 when a different creator tries to end the session", async () => {
    const stream_id = "stream_end_2";
    await POST(
      makeRequest("POST", { creator_id: "creator_owner", stream_id, title: "Title" })
    );

    const res = await DELETE(
      makeRequest("DELETE", { creator_id: "creator_other", stream_id })
    );
    expect(res.status).toBe(403);
  });

  it("returns 404 when the stream has no active session to end", async () => {
    const res = await DELETE(
      makeRequest("DELETE", { creator_id: "creator_1", stream_id: "stream_never_started" })
    );
    expect(res.status).toBe(404);
  });
});
