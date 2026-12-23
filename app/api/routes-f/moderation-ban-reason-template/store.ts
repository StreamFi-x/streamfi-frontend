import type { BanReasonTemplate } from "./types";

/** In-memory store, keyed by template id. Exported so tests can reset between runs. */
export const templates = new Map<string, BanReasonTemplate>();

const SEED: BanReasonTemplate[] = [
  {
    id: "tmpl_1",
    creator_id: "creator_001",
    label: "Spam",
    message: "Banned for repeated spam links in chat.",
    created_at: "2026-06-20T10:00:00Z",
    updated_at: "2026-06-20T10:00:00Z",
  },
];

let seq = SEED.length;

function seedStore(): void {
  templates.clear();
  for (const entry of SEED) {
    templates.set(entry.id, { ...entry });
  }
  seq = SEED.length;
}

seedStore();

export function resetStore(): void {
  seedStore();
}

export function listTemplates(creatorId: string): BanReasonTemplate[] {
  return [...templates.values()]
    .filter(t => t.creator_id === creatorId)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export function createTemplate(
  creatorId: string,
  label: string,
  message: string,
  now: number = Date.now()
): BanReasonTemplate {
  seq += 1;
  const nowIso = new Date(now).toISOString();
  const entry: BanReasonTemplate = {
    id: `tmpl_${seq}`,
    creator_id: creatorId,
    label,
    message,
    created_at: nowIso,
    updated_at: nowIso,
  };
  templates.set(entry.id, entry);
  return entry;
}
