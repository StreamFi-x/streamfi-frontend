export const NOTIFICATION_CATEGORIES = [
  "mention",
  "payment",
  "subscription",
  "system",
] as const;
export const PRIORITIES = ["low", "normal", "high"] as const;

export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];
export type Priority = (typeof PRIORITIES)[number];

const overrides = new Map<string, Map<NotificationCategory, Priority>>();

export function listOverrides(userId: string): Record<string, Priority> {
  return Object.fromEntries(overrides.get(userId)?.entries() ?? []);
}

export function setOverride(
  userId: string,
  category: NotificationCategory,
  priority: Priority
) {
  const byCategory =
    overrides.get(userId) ?? new Map<NotificationCategory, Priority>();
  byCategory.set(category, priority);
  overrides.set(userId, byCategory);
}

export function clearOverrides(): void {
  overrides.clear();
}
