/**
 * In-memory subscription and reminder registry, process-local. The subscription store is read by
 * this route; reminders are recorded here until a scheduler owns delivery.
 */
export interface SubscriptionRecord {
  subscriptionId: string;
  subscriberId: string;
  expiresAt: Date;
}

export interface ReminderRecord {
  reminderId: string;
  subscriptionId: string;
  subscriberId: string;
  sendAt: Date;
}

const subscriptions = new Map<string, SubscriptionRecord>();
const reminders: ReminderRecord[] = [];

export function putSubscription(record: SubscriptionRecord): void {
  subscriptions.set(record.subscriptionId, { ...record });
}

export function getSubscription(subscriptionId: string): SubscriptionRecord | undefined {
  const record = subscriptions.get(subscriptionId);
  return record ? { ...record } : undefined;
}

export function recordReminder(record: ReminderRecord): void {
  reminders.push({ ...record });
}

export function listReminders(): ReminderRecord[] {
  return reminders.map((r) => ({ ...r }));
}

export function clearSubscriptionStore(): void {
  subscriptions.clear();
  reminders.length = 0;
}
