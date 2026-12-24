import { NextRequest } from "next/server";
import { POST, GET } from "../route";

function makeRequest(
  method: "POST" | "GET",
  body?: unknown,
  url = "http://localhost/api/routes-f/creator-live-shopping-product-tag"
): NextRequest {
  return new NextRequest(url, {
    method,
    ...(body !== undefined
      ? { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }
      : {}),
  });
}

describe("POST /api/routes-f/creator-live-shopping-product-tag", () => {
  it("adds a new product tag to a session", async () => {
    const res = await POST(
      makeRequest("POST", {
        session_id: "session_new_1",
        product_id: "product_a",
        product_name: "Tote bag",
        price_usdc: 20,
      })
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      session_id: "session_new_1",
      product_id: "product_a",
      product_name: "Tote bag",
      price_usdc: 20,
    });
    expect(typeof body.tag_id).toBe("string");
  });

  it("returns 409 when the same product is tagged twice on a session", async () => {
    const session_id = "session_dup_1";
    await POST(
      makeRequest("POST", {
        session_id,
        product_id: "product_dup",
        product_name: "Mug",
        price_usdc: 10,
      })
    );
    const res = await POST(
      makeRequest("POST", {
        session_id,
        product_id: "product_dup",
        product_name: "Mug",
        price_usdc: 10,
      })
    );
    expect(res.status).toBe(409);
  });

  it("returns 400 for a negative price_usdc", async () => {
    const res = await POST(
      makeRequest("POST", {
        session_id: "session_neg_1",
        product_id: "product_b",
        product_name: "Sticker",
        price_usdc: -1,
      })
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 when product_name is missing", async () => {
    const res = await POST(
      makeRequest("POST", {
        session_id: "session_missing_1",
        product_id: "product_c",
        price_usdc: 5,
      })
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid JSON body", async () => {
    const req = new NextRequest(
      "http://localhost/api/routes-f/creator-live-shopping-product-tag",
      { method: "POST", body: "not-json", headers: { "Content-Type": "application/json" } }
    );
    const res = await POST(req);
    expect(res.status).toBe(400);
  });
});

describe("GET /api/routes-f/creator-live-shopping-product-tag", () => {
  it("lists the tags already seeded for a session", async () => {
    const res = await GET(
      makeRequest(
        "GET",
        undefined,
        "http://localhost/api/routes-f/creator-live-shopping-product-tag?session_id=session_seeded_1"
      )
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.session_id).toBe("session_seeded_1");
    expect(body.tags.length).toBeGreaterThanOrEqual(1);
  });

  it("returns an empty list for a session with no tags", async () => {
    const res = await GET(
      makeRequest(
        "GET",
        undefined,
        "http://localhost/api/routes-f/creator-live-shopping-product-tag?session_id=session_empty_1"
      )
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.tags).toEqual([]);
  });

  it("returns 400 when session_id query param is missing", async () => {
    const res = await GET(
      makeRequest("GET", undefined, "http://localhost/api/routes-f/creator-live-shopping-product-tag")
    );
    expect(res.status).toBe(400);
  });
});
