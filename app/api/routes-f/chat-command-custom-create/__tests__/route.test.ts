/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { POST } from "../route";

function makeReq(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/routes-f/chat-command-custom-create", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

describe("POST /api/routes-f/chat-command-custom-create", () => {
  it("requires creator_id", async () => {
    const res = await POST(
      makeReq({
        trigger: "!test",
        response_template: "test response",
      })
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("creator_id");
  });

  it("requires trigger", async () => {
    const res = await POST(
      makeReq({
        creator_id: "creator_alice",
        response_template: "test response",
      })
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("trigger");
  });

  it("requires response_template", async () => {
    const res = await POST(
      makeReq({
        creator_id: "creator_alice",
        trigger: "!test",
      })
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("response_template");
  });

  it("validates trigger format - must start with !", async () => {
    const res = await POST(
      makeReq({
        creator_id: "creator_alice",
        trigger: "test",
        response_template: "response",
      })
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("trigger");
  });

  it("validates trigger format - only word chars and hyphens allowed", async () => {
    const res = await POST(
      makeReq({
        creator_id: "creator_alice",
        trigger: "!test@invalid",
        response_template: "response",
      })
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("trigger");
  });

  it("rejects cooldown_seconds below 0", async () => {
    const res = await POST(
      makeReq({
        creator_id: "creator_alice",
        trigger: "!test",
        response_template: "response",
        cooldown_seconds: -1,
      })
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("cooldown_seconds");
  });

  it("rejects cooldown_seconds above 3600", async () => {
    const res = await POST(
      makeReq({
        creator_id: "creator_alice",
        trigger: "!test",
        response_template: "response",
        cooldown_seconds: 3601,
      })
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("cooldown_seconds");
  });

  it("rejects invalid permissions value", async () => {
    const res = await POST(
      makeReq({
        creator_id: "creator_alice",
        trigger: "!test",
        response_template: "response",
        permissions: "invalid",
      })
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("Invalid query parameters");
  });

  it("rejects response_template over 500 chars", async () => {
    const longTemplate = "x".repeat(501);
    const res = await POST(
      makeReq({
        creator_id: "creator_alice",
        trigger: "!test",
        response_template: longTemplate,
      })
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("response_template");
  });

  it("rejects unknown creator (authorization check)", async () => {
    const res = await POST(
      makeReq({
        creator_id: "unknown_creator",
        trigger: "!test",
        response_template: "response",
      })
    );
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error).toContain("Creator not found");
  });

  it("rejects duplicate trigger for same creator", async () => {
    const res = await POST(
      makeReq({
        creator_id: "creator_alice",
        trigger: "!discord",
        response_template: "duplicate command",
      })
    );
    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.error).toContain("already exists");
  });

  it("allows duplicate trigger for different creator", async () => {
    const res = await POST(
      makeReq({
        creator_id: "creator_bob",
        trigger: "!discord",
        response_template: "bob's discord link",
      })
    );
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.command.trigger).toBe("!discord");
  });

  it("creates command successfully with required fields only", async () => {
    const res = await POST(
      makeReq({
        creator_id: "creator_alice",
        trigger: "!newcmd",
        response_template: "new command response",
      })
    );
    expect(res.status).toBe(201);
    const body = await res.json();

    expect(body.command).toMatchObject({
      id: expect.stringMatching(/^cmd_custom_/),
      trigger: "!newcmd",
      response_template: "new command response",
      cooldown_seconds: 5, // default
      enabled: true,
      permissions: "everyone", // default
      created_at: expect.any(String),
      updated_at: expect.any(String),
    });

    // creator_id should NOT be in response
    expect(body.command.creator_id).toBeUndefined();
  });

  it("creates command successfully with all optional fields", async () => {
    const res = await POST(
      makeReq({
        creator_id: "creator_alice",
        trigger: "!premium",
        response_template: "Premium access available!",
        cooldown_seconds: 120,
        permissions: "subscribers",
      })
    );
    expect(res.status).toBe(201);
    const body = await res.json();

    expect(body.command).toMatchObject({
      trigger: "!premium",
      response_template: "Premium access available!",
      cooldown_seconds: 120,
      permissions: "subscribers",
      enabled: true,
    });
  });

  it("sets enabled to true by default", async () => {
    const res = await POST(
      makeReq({
        creator_id: "creator_alice",
        trigger: "!enabled-test",
        response_template: "test",
      })
    );
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.command.enabled).toBe(true);
  });

  it("generates unique command IDs", async () => {
    const res1 = await POST(
      makeReq({
        creator_id: "creator_bob",
        trigger: "!unique1",
        response_template: "response1",
      })
    );
    const res2 = await POST(
      makeReq({
        creator_id: "creator_bob",
        trigger: "!unique2",
        response_template: "response2",
      })
    );

    expect(res1.status).toBe(201);
    expect(res2.status).toBe(201);

    const body1 = await res1.json();
    const body2 = await res2.json();

    expect(body1.command.id).not.toBe(body2.command.id);
  });

  it("sets created_at and updated_at timestamps", async () => {
    const beforeTime = new Date();
    const res = await POST(
      makeReq({
        creator_id: "creator_alice",
        trigger: "!timestamp",
        response_template: "test",
      })
    );
    const afterTime = new Date();

    expect(res.status).toBe(201);
    const body = await res.json();

    const createdAt = new Date(body.command.created_at);
    const updatedAt = new Date(body.command.updated_at);

    expect(createdAt.getTime()).toBeGreaterThanOrEqual(beforeTime.getTime());
    expect(createdAt.getTime()).toBeLessThanOrEqual(afterTime.getTime());
    expect(updatedAt.getTime()).toBeGreaterThanOrEqual(beforeTime.getTime());
    expect(updatedAt.getTime()).toBeLessThanOrEqual(afterTime.getTime());
  });

  it("supports all permission levels", async () => {
    const permissions = ["everyone", "subscribers", "mods", "creator"];

    for (const perm of permissions) {
      const res = await POST(
        makeReq({
          creator_id: "creator_bob",
          trigger: `!perm_${perm}`,
          response_template: `${perm} permission test`,
          permissions: perm,
        })
      );

      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.command.permissions).toBe(perm);
    }
  });

  it("allows hyphenated trigger names", async () => {
    const res = await POST(
      makeReq({
        creator_id: "creator_alice",
        trigger: "!my-awesome-cmd",
        response_template: "hyphenated trigger",
      })
    );
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.command.trigger).toBe("!my-awesome-cmd");
  });

  it("allows underscored trigger names", async () => {
    const res = await POST(
      makeReq({
        creator_id: "creator_alice",
        trigger: "!my_awesome_cmd",
        response_template: "underscored trigger",
      })
    );
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.command.trigger).toBe("!my_awesome_cmd");
  });

  it("requires trigger to be at least 2 characters (including !)", async () => {
    const res = await POST(
      makeReq({
        creator_id: "creator_alice",
        trigger: "!",
        response_template: "too short",
      })
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("trigger");
  });
});
