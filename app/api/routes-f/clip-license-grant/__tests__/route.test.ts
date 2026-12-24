import { NextRequest } from "next/server";
import { POST, GET } from "../route";

function makeRequest(
  method: "POST" | "GET",
  body?: unknown,
  url = "http://localhost/api/routes-f/clip-license-grant"
): NextRequest {
  return new NextRequest(url, {
    method,
    ...(body !== undefined
      ? { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }
      : {}),
  });
}

describe("POST /api/routes-f/clip-license-grant", () => {
  it("records a grant decision", async () => {
    const res = await POST(
      makeRequest("POST", {
        request_id: "req_new_1",
        clip_id: "clip_x",
        decision: "granted",
        granted_by: "creator_x",
      })
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      request_id: "req_new_1",
      clip_id: "clip_x",
      decision: "granted",
      granted_by: "creator_x",
    });
  });

  it("records a denial decision", async () => {
    const res = await POST(
      makeRequest("POST", {
        request_id: "req_new_2",
        clip_id: "clip_y",
        decision: "denied",
        granted_by: "creator_y",
      })
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.decision).toBe("denied");
  });

  it("returns 409 when the same request is decided twice", async () => {
    await POST(
      makeRequest("POST", {
        request_id: "req_dup_1",
        clip_id: "clip_z",
        decision: "granted",
        granted_by: "creator_z",
      })
    );
    const res = await POST(
      makeRequest("POST", {
        request_id: "req_dup_1",
        clip_id: "clip_z",
        decision: "denied",
        granted_by: "creator_z",
      })
    );
    expect(res.status).toBe(409);
  });

  it("returns 400 for an invalid decision value", async () => {
    const res = await POST(
      makeRequest("POST", {
        request_id: "req_bad_1",
        clip_id: "clip_w",
        decision: "maybe",
        granted_by: "creator_w",
      })
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 when granted_by is missing", async () => {
    const res = await POST(
      makeRequest("POST", {
        request_id: "req_missing_1",
        clip_id: "clip_v",
        decision: "granted",
      })
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid JSON body", async () => {
    const req = new NextRequest("http://localhost/api/routes-f/clip-license-grant", {
      method: "POST",
      body: "not-json",
      headers: { "Content-Type": "application/json" },
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });
});

describe("GET /api/routes-f/clip-license-grant", () => {
  it("returns a seeded decision by request_id", async () => {
    const res = await GET(
      makeRequest(
        "GET",
        undefined,
        "http://localhost/api/routes-f/clip-license-grant?request_id=req_already_decided_1"
      )
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.decision).toBe("granted");
  });

  it("returns 404 when no decision has been made yet", async () => {
    const res = await GET(
      makeRequest(
        "GET",
        undefined,
        "http://localhost/api/routes-f/clip-license-grant?request_id=req_never_decided"
      )
    );
    expect(res.status).toBe(404);
  });

  it("returns 400 when request_id query param is missing", async () => {
    const res = await GET(
      makeRequest("GET", undefined, "http://localhost/api/routes-f/clip-license-grant")
    );
    expect(res.status).toBe(400);
  });
});
