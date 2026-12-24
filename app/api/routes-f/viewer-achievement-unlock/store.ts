import type { UnlockedAchievement } from "./types";

const unlockedByViewer = new Map<string, UnlockedAchievement[]>();

export function listUnlocked(viewerId: string): UnlockedAchievement[] {
  return unlockedByViewer.get(viewerId) ?? [];
}

export function isUnlocked(viewerId: string, achievementId: string): boolean {
  return listUnlocked(viewerId).some((u) => u.achievement_id === achievementId);
}

export function unlock(viewerId: string, achievementId: string): UnlockedAchievement {
  const existing = unlockedByViewer.get(viewerId) ?? [];
  const already = existing.find((u) => u.achievement_id === achievementId);
  if (already) {return already;}

  const entry: UnlockedAchievement = {
    achievement_id: achievementId,
    unlocked_at: new Date().toISOString(),
  };
  existing.push(entry);
  unlockedByViewer.set(viewerId, existing);
  return entry;
}

export function _resetStore(): void {
  unlockedByViewer.clear();
}
