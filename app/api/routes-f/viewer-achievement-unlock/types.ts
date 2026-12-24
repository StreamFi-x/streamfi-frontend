export interface UnlockedAchievement {
  achievement_id: string;
  unlocked_at: string;
}

export interface UnlockAchievementBody {
  viewer_id: string;
  achievement_id: string;
}

export interface GetUnlockedResponse {
  viewer_id: string;
  unlocked: UnlockedAchievement[];
}
