import type { ContentCalendarEntry } from "./types";

/** In-memory store, keyed by entry id. Exported so tests can reset between runs. */
export const calendarEntries = new Map<string, ContentCalendarEntry>();

let seq = 0;

function seedStore(): void {
  calendarEntries.clear();
  seq = 0;
}

seedStore();

export function resetStore(): void {
  seedStore();
}

export function listEntries(creatorId: string): ContentCalendarEntry[] {
  return [...calendarEntries.values()]
    .filter(e => e.creator_id === creatorId)
    .sort((a, b) => a.scheduled_for.localeCompare(b.scheduled_for));
}

export function createEntry(
  creatorId: string,
  title: string,
  scheduledFor: string,
  notes: string,
  now: number = Date.now()
): ContentCalendarEntry {
  seq += 1;
  const nowIso = new Date(now).toISOString();
  const entry: ContentCalendarEntry = {
    id: `cal_${seq}`,
    creator_id: creatorId,
    title,
    scheduled_for: scheduledFor,
    notes,
    created_at: nowIso,
    updated_at: nowIso,
  };
  calendarEntries.set(entry.id, entry);
  return entry;
}

export function getEntry(id: string): ContentCalendarEntry | undefined {
  return calendarEntries.get(id);
}
