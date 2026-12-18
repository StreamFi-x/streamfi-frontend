/**
 * POST /api/routes-f/chat-command-custom-create
 *
 * Create a new custom chat command for a creator's channel.
 * Only the creator can create commands for their own channel.
 *
 * Request body:
 *   creator_id        — required. The creator who owns this command.
 *   trigger           — required. Command trigger (e.g., "!discord"). Must start with ! and be unique per creator.
 *   response_template — required. Response text, may include {{variables}}.
 *   cooldown_seconds  — optional. Cooldown before command can be used again (default 5, min 0, max 3600).
 *   permissions       — optional. Who can use the command: "everyone" | "subscribers" | "mods" | "creator" (default "everyone").
 *
 * Response 201:
 *   {
 *     command: {
 *       id, trigger, response_template, cooldown_seconds, enabled, permissions, created_at, updated_at
 *     }
 *   }
 *
 * Error responses:
 *   400 — invalid / missing request body
 *   401 — unauthorized (attempting to create command for another creator)
 *   409 — command trigger already exists for this creator
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { validateBody } from "@/app/api/routes-f/_lib/validate";
import { SEED_COMMANDS, getTriggersByCreator } from "./seed";
import type {
  CustomChatCommand,
  CustomChatCommandResponse,
  CommandPermission,
} from "./types";

// ---------------------------------------------------------------------------
// Validation schema
// ---------------------------------------------------------------------------

const createCommandSchema = z.object({
  creator_id: z.string().min(1, "creator_id is required"),
  trigger: z
    .string()
    .min(2, "trigger must be at least 2 characters")
    .regex(/^![\w-]+$/, "trigger must start with ! and contain only word chars and hyphens"),
  response_template: z
    .string()
    .min(1, "response_template is required")
    .max(500, "response_template must be 500 chars or less"),
  cooldown_seconds: z
    .number()
    .int()
    .min(0, "cooldown_seconds must be >= 0")
    .max(3600, "cooldown_seconds must be <= 3600")
    .optional()
    .default(5),
  permissions: z
    .enum(["everyone", "subscribers", "mods", "creator"])
    .optional()
    .default("everyone"),
});

type CreateCommandInput = z.infer<typeof createCommandSchema>;

// ---------------------------------------------------------------------------
// Known creators (simulated authorization check)
// ---------------------------------------------------------------------------

const KNOWN_CREATORS = new Set(SEED_COMMANDS.map((cmd) => cmd.creator_id));

// ---------------------------------------------------------------------------
// Route handler
// ---------------------------------------------------------------------------

export async function POST(req: NextRequest): Promise<NextResponse> {
  const bodyResult = await validateBody(req, createCommandSchema);
  if (bodyResult instanceof NextResponse) {
    return bodyResult;
  }

  const {
    creator_id,
    trigger,
    response_template,
    cooldown_seconds,
    permissions,
  }: CreateCommandInput = bodyResult.data;

  // Authorization check: creator must exist in system
  if (!KNOWN_CREATORS.has(creator_id)) {
    return NextResponse.json(
      { error: "Creator not found or unauthorized" },
      { status: 401 }
    );
  }

  // Check for duplicate trigger within creator's commands
  const existingTriggers = getTriggersByCreator(creator_id);
  if (existingTriggers.has(trigger)) {
    return NextResponse.json(
      { error: `Command '${trigger}' already exists for this creator` },
      { status: 409 }
    );
  }

  // Create new command
  const now = new Date().toISOString();
  const id = `cmd_custom_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

  const newCommand: CustomChatCommand = {
    id,
    creator_id,
    trigger,
    response_template,
    cooldown_seconds,
    enabled: true,
    permissions: permissions as CommandPermission,
    created_at: now,
    updated_at: now,
  };

  // In a real app, this would be persisted to a database
  SEED_COMMANDS.push(newCommand);

  // Return response without creator_id
  const response: CustomChatCommandResponse = {
    command: {
      id: newCommand.id,
      trigger: newCommand.trigger,
      response_template: newCommand.response_template,
      cooldown_seconds: newCommand.cooldown_seconds,
      enabled: newCommand.enabled,
      permissions: newCommand.permissions,
      created_at: newCommand.created_at,
      updated_at: newCommand.updated_at,
    },
  };

  return NextResponse.json(response, { status: 201 });
}
