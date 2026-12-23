import type { AchievementDefinition } from "./types";

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: "first-message",
    name: "First Message",
    description: "Send your first chat message in any stream.",
    category: "chat",
    icon: "💬",
  },
  {
    id: "chat-regular",
    name: "Chat Regular",
    description: "Send 100 chat messages across all streams.",
    category: "chat",
    icon: "🗨️",
  },
  {
    id: "first-tip",
    name: "First Tip",
    description: "Send your first tip to a creator.",
    category: "tipping",
    icon: "💸",
  },
  {
    id: "big-spender",
    name: "Big Spender",
    description: "Tip a total of 100 USDC to one or more creators.",
    category: "tipping",
    icon: "💰",
  },
  {
    id: "loyal-viewer",
    name: "Loyal Viewer",
    description: "Watch the same creator's streams for 7 consecutive days.",
    category: "loyalty",
    icon: "🔥",
  },
  {
    id: "fan-artist",
    name: "Fan Artist",
    description: "Submit fan art that gets approved by a creator.",
    category: "community",
    icon: "🎨",
  },
];

export function getAchievementById(id: string): AchievementDefinition | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id);
}

export function listAchievements(category?: string): AchievementDefinition[] {
  if (!category) {return ACHIEVEMENTS;}
  return ACHIEVEMENTS.filter((a) => a.category === category);
}
