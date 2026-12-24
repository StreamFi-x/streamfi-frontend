import type { AnonymousPreference } from "./types";

// In-memory store: `${viewer_id}:${creator_id}` -> AnonymousPreference
const preferenceStore = new Map<string, AnonymousPreference>();

function storeKey(viewer_id: string, creator_id: string): string {
  return `${viewer_id}:${creator_id}`;
}

export function getPreference(viewer_id: string, creator_id: string): AnonymousPreference {
  const existing = preferenceStore.get(storeKey(viewer_id, creator_id));
  if (existing) {return existing;}

  return {
    viewer_id,
    creator_id,
    anonymous: false,
    updated_at: new Date(0).toISOString(),
  };
}

export function setPreference(pref: AnonymousPreference): void {
  preferenceStore.set(storeKey(pref.viewer_id, pref.creator_id), pref);
}

/** Reset store — used in tests */
export function _resetStore(): void {
  preferenceStore.clear();
}
