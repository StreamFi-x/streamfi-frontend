/**
 * Types for POST /api/routes-f/chat-command-custom-create
 */

export interface CustomChatCommand {
  id: string;
  creator_id: string;
  trigger: string;
  response_template: string;
  cooldown_seconds: number;
  enabled: boolean;
  permissions: CommandPermission;
  created_at: string;
  updated_at: string;
}

export type CommandPermission = "everyone" | "subscribers" | "mods" | "creator";

export interface CustomChatCommandRequest {
  creator_id: string;
  trigger: string;
  response_template: string;
  cooldown_seconds?: number;
  permissions?: CommandPermission;
}

export interface CustomChatCommandResponse {
  command: Omit<CustomChatCommand, "creator_id">;
}
