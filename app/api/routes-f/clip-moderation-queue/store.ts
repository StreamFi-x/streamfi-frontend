/**
 * Process-local moderation queue of reported clips, oldest first. Reports are enqueued by the
 * clip-report flow. This route only reads the queue.
 */
export interface QueuedReport {
  reportId: string;
  clipId: string;
  reason: string;
  createdAt: number;
}

let queue: QueuedReport[] = [];

export function enqueueReport(report: QueuedReport): void {
  queue.push({ ...report });
  queue.sort((a, b) => a.createdAt - b.createdAt || a.reportId.localeCompare(b.reportId));
}

export function listPendingReports(limit: number): QueuedReport[] {
  return queue.slice(0, limit).map((r) => ({ ...r }));
}

export function clearModerationQueue(): void {
  queue = [];
}
