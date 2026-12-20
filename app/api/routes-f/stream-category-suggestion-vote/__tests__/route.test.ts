/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { POST, GET, streamCategorySuggestionVotes } from "../route";

function makeRequest(body: unknown): NextRequest {
  return new NextRequest(
    "http://localhost/api/routes-f/stream-category-suggestion-vote",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );
}

beforeEach(() => {
  streamCategorySuggestionVotes.clear();
});

describe("POST /api/routes-f/stream-category-suggestion-vote", () => {
  it("records an upvote", async () => {
    const res = await POST(
      makeRequest({
        suggestion_id: "suggestion-1",
        voter_id: "viewer-1",
        vote: "up",
      })
    );
    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toEqual({
      suggestion_id: "suggestion-1",
      vote: "up",
      upvotes: 1,
      downvotes: 0,
      total_votes: 1,
    });
  });

  it("rejects a duplicate vote from the same voter", async () => {
    await POST(
      makeRequest({
        suggestion_id: "suggestion-2",
        voter_id: "viewer-2",
        vote: "up",
      })
    );
    const res = await POST(
      makeRequest({
        suggestion_id: "suggestion-2",
        voter_id: "viewer-2",
        vote: "down",
      })
    );
    expect(res.status).toBe(409);
  });

  it("rejects missing suggestion_id", async () => {
    expect((await POST(makeRequest({ vote: "up" }))).status).toBe(400);
  });

  it("rejects missing vote", async () => {
    expect(
      (await POST(makeRequest({ suggestion_id: "suggestion-3" }))).status
    ).toBe(400);
  });

  it("supports boolean and numeric vote values", async () => {
    const up = await POST(
      makeRequest({
        category_suggestion_id: "suggestion-4",
        viewer_id: "viewer-4",
        vote: true,
      })
    );
    const down = await POST(
      makeRequest({
        suggestion_id: "suggestion-4",
        viewer_id: "viewer-5",
        vote: -1,
      })
    );
    expect(up.status).toBe(201);
    expect(down.status).toBe(201);
  });

  it("rejects invalid JSON", async () => {
    const req = new NextRequest(
      "http://localhost/api/routes-f/stream-category-suggestion-vote",
      { method: "POST", body: "not-json" }
    );
    expect((await POST(req)).status).toBe(400);
  });
});

describe("GET /api/routes-f/stream-category-suggestion-vote", () => {
  it("returns aggregate vote counts", async () => {
    await POST(
      makeRequest({
        suggestion_id: "suggestion-5",
        voter_id: "viewer-5",
        vote: "down",
      })
    );
    const res = await GET(
      new NextRequest(
        "http://localhost/api/routes-f/stream-category-suggestion-vote?suggestion_id=suggestion-5"
      )
    );
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      suggestion_id: "suggestion-5",
      upvotes: 0,
      downvotes: 1,
      total_votes: 1,
    });
  });

  it("returns 400 when suggestion_id is missing", async () => {
    const res = await GET(
      new NextRequest(
        "http://localhost/api/routes-f/stream-category-suggestion-vote"
      )
    );
    expect(res.status).toBe(400);
  });
});
