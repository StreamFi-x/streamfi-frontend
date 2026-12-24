import { NextRequest } from "next/server";
import { POST, PUT, GET } from "../route";
import { MAX_ATTEMPTS } from "../store";

function makeRequest(
  method: "POST" | "PUT" | "GET",
  body?: unknown,
  url = "http://localhost/api/routes-f/notification-webhook-retry-queue"
): NextRequest {
  return new NextRequest(url, {
    method,
    ...(body !== undefined
      ? { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }
      : {}),
  });
}

describe("POST /api/routes-f/notification-webhook-retry-queue", () => {
  it("enqueues a new entry", async () => {
    const res = await POST(
      makeRequest("POST", {
        webhook_url: "https://example.com/hooks/x",
        event_type: "tip.received",
        payload: { amount: 10 },
      })
    );
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body).toMatchObject({
      webhook_url: "https://example.com/hooks/x",
      event_type: "tip.received",
      status: "queued",
      attempts: 0,
    });
  });

  it("returns 400 for an invalid webhook_url", async () => {
    const res = await POST(
      makeRequest("POST", {
        webhook_url: "not-a-url",
        event_type: "tip.received",
        payload: {},
      })
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 when event_type is missing", async () => {
    const res = await POST(
      makeRequest("POST", { webhook_url: "https://example.com/hooks/x", payload: {} })
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid JSON body", async () => {
    const req = new NextRequest(
      "http://localhost/api/routes-f/notification-webhook-retry-queue",
      { method: "POST", body: "not-json", headers: { "Content-Type": "application/json" } }
    );
    const res = await POST(req);
    expect(res.status).toBe(400);
  });
});

describe("PUT /api/routes-f/notification-webhook-retry-queue", () => {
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

  it("marks the entry delivered on a successful attempt", async () => {
    const enqueueRes = await POST(
      makeRequest("POST", {
        webhook_url: "https://example.com/hooks/ok",
        event_type: "tip.received",
        payload: {},
      })
    );
    const { id } = await enqueueRes.json();

    fetchSpy.mockResolvedValue(new Response(null, { status: 200 }));
    const res = await PUT(makeRequest("PUT", { id }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("delivered");
    expect(body.attempts).toBe(1);
  });

  it("reschedules with backoff after a failed attempt below MAX_ATTEMPTS", async () => {
    const enqueueRes = await POST(
      makeRequest("POST", {
        webhook_url: "https://example.com/hooks/flaky",
        event_type: "tip.received",
        payload: {},
      })
    );
    const { id } = await enqueueRes.json();

    fetchSpy.mockResolvedValue(new Response(null, { status: 500 }));
    const res = await PUT(makeRequest("PUT", { id }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("queued");
    expect(body.attempts).toBe(1);
    expect(body.next_attempt_at).not.toBeNull();
    expect(body.last_error).toContain("non-2xx");
  });

  it("marks the entry permanently failed after MAX_ATTEMPTS", async () => {
    const enqueueRes = await POST(
      makeRequest("POST", {
        webhook_url: "https://example.com/hooks/always-down",
        event_type: "tip.received",
        payload: {},
      })
    );
    const { id } = await enqueueRes.json();

    fetchSpy.mockResolvedValue(new Response(null, { status: 500 }));

    let last;
    for (let i = 0; i < MAX_ATTEMPTS; i++) {
      last = await PUT(makeRequest("PUT", { id }));
    }
    const body = await last!.json();
    expect(body.status).toBe("failed");
    expect(body.attempts).toBe(MAX_ATTEMPTS);
    expect(body.next_attempt_at).toBeNull();
  });

  it("returns 409 when retrying an already-terminal entry", async () => {
    const res = await PUT(makeRequest("PUT", { id: "queue_seeded_1" }));
    expect(res.status).toBe(409);
  });

  it("returns 404 for an unknown id", async () => {
    const res = await PUT(makeRequest("PUT", { id: "does_not_exist" }));
    expect(res.status).toBe(404);
  });

  it("returns 400 when id is missing", async () => {
    const res = await PUT(makeRequest("PUT", {}));
    expect(res.status).toBe(400);
  });
});

describe("GET /api/routes-f/notification-webhook-retry-queue", () => {
  it("returns a seeded entry", async () => {
    const res = await GET(
      makeRequest(
        "GET",
        undefined,
        "http://localhost/api/routes-f/notification-webhook-retry-queue?id=queue_seeded_1"
      )
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.id).toBe("queue_seeded_1");
    expect(body.status).toBe("failed");
  });

  it("returns 404 for an unknown id", async () => {
    const res = await GET(
      makeRequest(
        "GET",
        undefined,
        "http://localhost/api/routes-f/notification-webhook-retry-queue?id=does_not_exist"
      )
    );
    expect(res.status).toBe(404);
  });

  it("returns 400 when id query param is missing", async () => {
    const res = await GET(
      makeRequest("GET", undefined, "http://localhost/api/routes-f/notification-webhook-retry-queue")
    );
    expect(res.status).toBe(400);
  });
});
