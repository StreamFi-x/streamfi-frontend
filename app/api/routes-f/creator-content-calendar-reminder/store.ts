export interface CalendarReminder {
  reminderId: string;
  userId: string;
  title: string;
  publishAt: number;
  remindMinutesBefore: number;
}

export const MAX_REMINDERS_PER_USER = 100;

const reminders = new Map<string, CalendarReminder>();

export function listReminders(userId: string): CalendarReminder[] {
  return [...reminders.values()]
    .filter((r) => r.userId === userId)
    .sort((a, b) => a.publishAt - b.publishAt);
}

export function addReminder(reminder: CalendarReminder): void {
  reminders.set(reminder.reminderId, reminder);
}

export function clearReminders(): void {
  reminders.clear();
}
