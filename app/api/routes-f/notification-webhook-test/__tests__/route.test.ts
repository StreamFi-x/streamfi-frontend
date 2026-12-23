import { NextRequest } from "next/server";
import { POST } from "../route";

function makeRequest(body?: unknown): NextRequest {
  return new NextRequest("http://localhost/api/routes-f/notification-webhook-test", {
    method: "POST",
    ...(body !== undefined
      ? { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }
      : {}),
  });
}

describe("POST /api/routes-f/notification-webhook-test", () => {
  let fetchSpy: jest.SpiedFunction<typeof fetch>;

  beforeEach(() => {
    if (typeof global.fetch !== "function") {
      (global as { fetch?: typeof fetch }).fetch = jest.fn();
    }
    fetchSpy = jest.spyOn(global, "fetch");
  });

  afterEach(() => {
    fetchSpy.mockRestore();
  });

  it("reports a successful delivery", async () => {
    fetchSpy.mockResolvedValue(new Response(null, { status: 200 }));

    const res = await POST(
      makeRequest({ webhook_url: "https://example.com/hooks/streamfi" })
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ delivered: true, status_code: 200, error: null });
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://example.com/hooks/streamfi",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("reports a failed delivery when the endpoint returns a non-2xx status", async () => {
    fetchSpy.mockResolvedValue(new Response(null, { status: 500 }));

    const res = await POST(
      makeRequest({ webhook_url: "https://example.com/hooks/streamfi" })
    );
    expect(res.status).toBe(502);
    const body = await res.json();
    expect(body.delivered).toBe(false);
    expect(body.status_code).toBe(500);
  });

  it("reports a failed delivery when the request throws", async () => {
    fetchSpy.mockRejectedValue(new Error("network unreachable"));

    const res = await POST(
      makeRequest({ webhook_url: "https://example.com/hooks/streamfi" })
    );
    expect(res.status).toBe(502);
    const body = await res.json();
    expect(body.delivered).toBe(false);
    expect(body.error).toContain("network unreachable");
  });

  it("returns 400 for a non-https webhook_url", async () => {
    const res = await POST(
      makeRequest({ webhook_url: "http://example.com/hooks/streamfi" })
    );
    expect(res.status).toBe(400);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("returns 400 for a localhost webhook_url", async () => {
    const res = await POST(
      makeRequest({ webhook_url: "https://localhost:3000/hooks" })
    );
    expect(res.status).toBe(400);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("returns 400 for a private IP webhook_url", async () => {
    const res = await POST(
      makeRequest({ webhook_url: "https://192.168.1.5/hooks" })
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 when webhook_url is missing", async () => {
    const res = await POST(makeRequest({}));
    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid JSON body", async () => {
    const req = new NextRequest("http://localhost/api/routes-f/notification-webhook-test", {
      method: "POST",
      body: "not-json",
      headers: { "Content-Type": "application/json" },
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });
});
