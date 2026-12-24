export interface PeakAlert {
  alertId: string;
  userId: string;
  streamId: string;
  threshold: number;
  createdAt: number;
}

export const MAX_ALERTS_PER_USER = 20;

const alerts = new Map<string, PeakAlert>();

export function listAlerts(userId: string): PeakAlert[] {
  return [...alerts.values()]
    .filter((a) => a.userId === userId)
    .sort((a, b) => a.createdAt - b.createdAt);
}

export function addAlert(alert: PeakAlert): void {
  alerts.set(alert.alertId, alert);
}

export function clearAlerts(): void {
  alerts.clear();
}
