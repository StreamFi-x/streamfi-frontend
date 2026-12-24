export type AchievementCategory = "chat" | "tipping" | "loyalty" | "community";

export interface AchievementDefinition {
  id: string;
  name: string;
  description: string;
  category: AchievementCategory;
  icon: string;
}

export interface GetAchievementCatalogResponse {
  achievements: AchievementDefinition[];
}
