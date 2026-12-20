/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { GET, POST, chatFollowersOnlyMode, chatFollowers } from "../route";

beforeEach(() => {
  chatFollowersOnlyMode.clear();
  chatFollowers.clear();
});

describe("GET /api/routes-f/chat-followers-only-mode-check", () => {
  it("allows chat when followers-only mode is disabled", async () => {
    const res = await GET(
      new NextRequest(
        "http://localhost/api/routes-f/chat-followers-only-mode-check?stream_id=stream-1&viewer_id=viewer-1"
      )
    );
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual(
      expect.objectContaining({
        stream_id: "stream-1",
        enabled: false,
        followers_only: false,
        allowed: true,
      })
    );
  });

  it("blocks a non-follower when mode is enabled", async () => {
    chatFollowersOnlyMode.set("stream-2", true);
    const res = await GET(
      new NextRequest(
        "http://localhost/api/routes-f/chat-followers-only-mode-check?stream_id=stream-2&viewer_id=viewer-2"
      )
    );
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual(
      expect.objectContaining({
        enabled: true,
        allowed: false,
        is_follower: false,
      })
    );
  });

  it("allows a follower when mode is enabled", async () => {
    chatFollowersOnlyMode.set("stream-3", true);
    chatFollowers.set("stream-3", new Set(["viewer-3"]));
    const res = await GET(
      new NextRequest(
        "http://localhost/api/routes-f/chat-followers-only-mode-check?stream_id=stream-3&user_id=viewer-3"
      )
    );
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual(
      expect.objectContaining({
        enabled: true,
        allowed: true,
        is_follower: true,
      })
    );
  });

  it("returns 400 when stream_id is missing", async () => {
    const res = await GET(
      new NextRequest(
        "http://localhost/api/routes-f/chat-followers-only-mode-check"
      )
    );
    expect(res.status).toBe(400);
  });
});

describe("POST /api/routes-f/chat-followers-only-mode-check", () => {
  it("updates followers-only mode", async () => {
    const res = await POST(
      new NextRequest(
        "http://localhost/api/routes-f/chat-followers-only-mode-check",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ stream_id: "stream-4", enabled: true }),
        }
      )
    );
    expect(res.status).toBe(200);
    expect(chatFollowersOnlyMode.get("stream-4")).toBe(true);
  });

  it("accepts followers_only alias", async () => {
    const res = await POST(
      new NextRequest(
        "http://localhost/api/routes-f/chat-followers-only-mode-check",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ stream_id: "stream-5", followers_only: true }),
        }
      )
    );
    expect(res.status).toBe(200);
  });

  it("rejects invalid JSON", async () => {
    const req = new NextRequest(
      "http://localhost/api/routes-f/chat-followers-only-mode-check",
      { method: "POST", body: "not-json" }
    );
    expect((await POST(req)).status).toBe(400);
  });
});
