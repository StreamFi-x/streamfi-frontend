import type { FreezeBalance } from "./types";

// In-memory store: `${viewer_id}:${creator_id}` -> FreezeBalance
export const freezeStore = new Map<string, FreezeBalance>();

export const MAX_FREEZES = 3;

export function storeKey(viewer_id: string, creator_id: string): string {
  return `${viewer_id}:${creator_id}`;
}

export function getBalance(viewer_id: string, creator_id: string): FreezeBalance {
  const existing = freezeStore.get(storeKey(viewer_id, creator_id));
  if (existing) {return existing;}

  return {
    viewer_id,
    creator_id,
    freezes_available: 0,
    updated_at: new Date(0).toISOString(),
  };
}

export function setBalance(balance: FreezeBalance): void {
  freezeStore.set(storeKey(balance.viewer_id, balance.creator_id), balance);
}

/** Reset store — used in tests */
export function _resetStore(): void {
  freezeStore.clear();
}
