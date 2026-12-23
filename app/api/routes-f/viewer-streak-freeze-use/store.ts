import type { FreezeUseRecord } from "./types";

// In-memory store: `${viewer_id}:${creator_id}` -> FreezeUseRecord[]
const usageStore = new Map<string, FreezeUseRecord[]>();

function storeKey(viewer_id: string, creator_id: string): string {
  return `${viewer_id}:${creator_id}`;
}

export function listUsage(viewer_id: string, creator_id: string): FreezeUseRecord[] {
  return usageStore.get(storeKey(viewer_id, creator_id)) ?? [];
}

export function wasUsedOn(viewer_id: string, creator_id: string, on_date: string): boolean {
  return listUsage(viewer_id, creator_id).some((r) => r.used_on === on_date);
}

export function recordUsage(record: FreezeUseRecord): void {
  const key = storeKey(record.viewer_id, record.creator_id);
  const existing = usageStore.get(key) ?? [];
  existing.push(record);
  usageStore.set(key, existing);
}

/** Reset store — used in tests */
export function _resetStore(): void {
  usageStore.clear();
}
