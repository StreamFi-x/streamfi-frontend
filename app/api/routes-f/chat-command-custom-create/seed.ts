import type { CustomChatCommand } from "./types";

/**
 * Seed custom chat commands for the StreamFi platform.
 * Commands are stored by creator_id.
 */
export const SEED_COMMANDS: CustomChatCommand[] = [
  // ── creator_alice ──────────────────────────────────────────────────────
  {
    id: "cmd_custom_001",
    creator_id: "creator_alice",
    trigger: "!discord",
    response_template: "Join our Discord at https://discord.gg/streamfi",
    cooldown_seconds: 30,
    enabled: true,
    permissions: "everyone",
    created_at: "2026-06-01T10:00:00Z",
    updated_at: "2026-06-01T10:00:00Z",
  },
  {
    id: "cmd_custom_002",
    creator_id: "creator_alice",
    trigger: "!socials",
    response_template: "Twitter: @streamfi | Instagram: @streamfi_official",
    cooldown_seconds: 20,
    enabled: true,
    permissions: "everyone",
    created_at: "2026-06-02T14:30:00Z",
    updated_at: "2026-06-02T14:30:00Z",
  },
  {
    id: "cmd_custom_003",
    creator_id: "creator_alice",
    trigger: "!vip",
    response_template: "VIP members get exclusive perks! Subscribe now for special benefits.",
    cooldown_seconds: 60,
    enabled: true,
    permissions: "subscribers",
    created_at: "2026-06-05T09:15:00Z",
    updated_at: "2026-06-05T09:15:00Z",
  },

  // ── creator_bob ────────────────────────────────────────────────────────
  {
    id: "cmd_custom_004",
    creator_id: "creator_bob",
    trigger: "!rules",
    response_template: "1. Be respectful. 2. No spam. 3. Have fun!",
    cooldown_seconds: 15,
    enabled: true,
    permissions: "everyone",
    created_at: "2026-06-03T11:00:00Z",
    updated_at: "2026-06-03T11:00:00Z",
  },
  {
    id: "cmd_custom_005",
    creator_id: "creator_bob",
    trigger: "!mods",
    response_template: "Big thanks to our amazing moderators keeping chat clean!",
    cooldown_seconds: 45,
    enabled: false,
    permissions: "mods",
    created_at: "2026-06-04T16:20:00Z",
    updated_at: "2026-06-04T16:20:00Z",
  },
];

export function getCommandsByCreator(creator_id: string): CustomChatCommand[] {
  return SEED_COMMANDS.filter((cmd) => cmd.creator_id === creator_id);
}

export function getTriggersByCreator(creator_id: string): Set<string> {
  return new Set(getCommandsByCreator(creator_id).map((cmd) => cmd.trigger));
}
