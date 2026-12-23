/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { GET, POST, suggestions, CATEGORIES } from "../stream-category-suggestion/route";

const CREATOR = "dddddddd-dddd-dddd-dddd-dddddddddddd";
const OTHER   = "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee";

jest.mock("@/lib/auth/verify-session", () => ({
  verifySession: jest.fn().mockImplementation((req: Request) => {
    const userId = (req as NextRequest).headers?.get("x-user-id") ?? CREATOR;
    return Promise.resolve({ ok: true, userId, wallet: null });
  }),
}));

const makeGet = (params: Record<string, string>, userId = CREATOR) => {
  const qs = new URLSearchParams(params).toString();
  return new NextRequest(`http://localhost/api/routes-f/stream-category-suggestion?${qs}`, {
    headers: { "x-user-id": userId },
  });
};

const makePost = (body: unknown, userId = CREATOR) =>
  new NextRequest("http://localhost/api/routes-f/stream-category-suggestion", {
    method: "POST",
    headers: { "content-type": "application/json", "x-user-id": userId },
    body: JSON.stringify(body),
  });

describe("GET — query-based catalog search (public)", () => {
  beforeEach(() => suggestions.clear());

  it("returns matching categories for a query", async () => {
    const res = await GET(makeGet({ query: "gam" }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.categories.length).toBeGreaterThan(0);
    expect(data.categories[0]).toContain("Gaming");
  });

  it("returns empty array for non-matching query", async () => {
    const res = await GET(makeGet({ query: "xyznonexistent" }));
    expect(res.status).toBe(200);
    expect((await res.json()).categories).toHaveLength(0);
  });

  it("respects limit parameter", async () => {
    const res = await GET(makeGet({ query: "a", limit: "2" }));
    expect(res.status).toBe(200);
    expect((await res.json()).categories.length).toBeLessThanOrEqual(2);
  });

  it("returns 400 when neither query nor creator_id provided", async () => {
    const res = await GET(new NextRequest("http://localhost/api/routes-f/stream-category-suggestion"));
    expect(res.status).toBe(400);
  });
});

describe("GET — creator suggestions (authenticated)", () => {
  beforeEach(() => suggestions.clear());

  it("returns suggestions for the authenticated creator", async () => {
    suggestions.set("s1", { suggestion_id: "s1", creator_id: CREATOR, suggested_category: "Crypto", current_category: null, submitted_at: new Date().toISOString() });
    const res = await GET(makeGet({ creator_id: CREATOR }));
    expect(res.status).toBe(200);
    expect((await res.json()).suggestions).toHaveLength(1);
  });

  it("returns 403 when requesting another creator's suggestions", async () => {
    const res = await GET(makeGet({ creator_id: OTHER }, CREATOR));
    expect(res.status).toBe(403);
  });
});

describe("POST", () => {
  beforeEach(() => suggestions.clear());

  it("creates a suggestion and returns 201", async () => {
    const res = await POST(makePost({ creator_id: CREATOR, suggested_category: "Crypto & NFTs" }));
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.suggestion.suggested_category).toBe("Crypto & NFTs");
    expect(data.suggestion.suggestion_id).toBeDefined();
  });

  it("stores optional current_category", async () => {
    const res = await POST(makePost({ creator_id: CREATOR, suggested_category: "DeFi", current_category: "Gaming" }));
    expect((await res.json()).suggestion.current_category).toBe("Gaming");
  });

  it("returns 403 when creator_id doesn't match session", async () => {
    expect((await POST(makePost({ creator_id: OTHER, suggested_category: "Test" }, CREATOR))).status).toBe(403);
  });

  it("returns 400 for too-short suggested_category", async () => {
    expect((await POST(makePost({ creator_id: CREATOR, suggested_category: "X" }))).status).toBe(400);
  });
});
