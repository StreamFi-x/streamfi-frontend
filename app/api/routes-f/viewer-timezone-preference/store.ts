const timezones = new Map<string, string>();

export const DEFAULT_TIMEZONE = "UTC";

export function getTimezone(userId: string): string {
  return timezones.get(userId) ?? DEFAULT_TIMEZONE;
}

export function setTimezone(userId: string, timezone: string): void {
  timezones.set(userId, timezone);
}

export function clearTimezones(): void {
  timezones.clear();
}
