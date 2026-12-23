import { NextRequest } from "next/server";
import { POST, GET } from "../route";

function makeRequest(
  method: "POST" | "GET",
  body?: unknown,
  url = "http://localhost/api/routes-f/clip-license-request"
): NextRequest {
  return new NextRequest(url, {
    method,
    ...(body !== undefined
      ? { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }
      : {}),
  });
}

describe("POST /api/routes-f/clip-license-request", () => {
  it("creates a new pending license request", async () => {
    const res = await POST(
      makeRequest("POST", {
        clip_id: "clip_a",
        requester_id: "requester_a",
        purpose: "Podcast re-upload",
      })
    );
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body).toMatchObject({
      clip_id: "clip_a",
      requester_id: "requester_a",
      purpose: "Podcast re-upload",
      status: "pending",
    });
    expect(typeof body.request_id).toBe("string");
  });

  it("returns 409 for a second pending request from the same requester on the same clip", async () => {
    await POST(
      makeRequest("POST", { clip_id: "clip_b", requester_id: "requester_b", purpose: "P1" })
    );
    const res = await POST(
      makeRequest("POST", { clip_id: "clip_b", requester_id: "requester_b", purpose: "P2" })
    );
    expect(res.status).toBe(409);
  });

  it("allows different requesters to request the same clip", async () => {
    await POST(
      makeRequest("POST", { clip_id: "clip_c", requester_id: "requester_c1", purpose: "P1" })
    );
    const res = await POST(
      makeRequest("POST", { clip_id: "clip_c", requester_id: "requester_c2", purpose: "P2" })
    );
    expect(res.status).toBe(201);
  });

  it("returns 400 when purpose is missing", async () => {
    const res = await POST(
      makeRequest("POST", { clip_id: "clip_d", requester_id: "requester_d" })
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid JSON body", async () => {
    const req = new NextRequest("http://localhost/api/routes-f/clip-license-request", {
      method: "POST",
      body: "not-json",
      headers: { "Content-Type": "application/json" },
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });
});

describe("GET /api/routes-f/clip-license-request", () => {
  it("returns a seeded request by id", async () => {
    const res = await GET(
      makeRequest(
        "GET",
        undefined,
        "http://localhost/api/routes-f/clip-license-request?request_id=req_seeded_1"
      )
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.request_id).toBe("req_seeded_1");
  });

  it("returns 404 for an unknown request_id", async () => {
    const res = await GET(
      makeRequest(
        "GET",
        undefined,
        "http://localhost/api/routes-f/clip-license-request?request_id=does_not_exist"
      )
    );
    expect(res.status).toBe(404);
  });

  it("returns 400 when request_id query param is missing", async () => {
    const res = await GET(
      makeRequest("GET", undefined, "http://localhost/api/routes-f/clip-license-request")
    );
    expect(res.status).toBe(400);
  });
});
