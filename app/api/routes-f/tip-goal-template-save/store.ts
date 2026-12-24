import type { TipGoalTemplate } from "./types";

// In-memory store: creator_id -> TipGoalTemplate[]
export const templateStore = new Map<string, TipGoalTemplate[]>();

export const MAX_TEMPLATES_PER_CREATOR = 20;

export function listTemplates(creator_id: string): TipGoalTemplate[] {
  return templateStore.get(creator_id) ?? [];
}

export function generateId(): string {
  return `tmpl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Save a template for a creator. If a template with the same title already
 * exists for this creator, it is overwritten in place (idempotent save)
 * rather than creating a duplicate.
 */
export function saveTemplate(input: { creator_id: string; title: string; goal_usdc: number }): {
  template: TipGoalTemplate;
  isNew: boolean;
} {
  const existingList = listTemplates(input.creator_id);
  const now = new Date().toISOString();

  const existingIndex = existingList.findIndex((t) => t.title === input.title);
  if (existingIndex !== -1) {
    const updated: TipGoalTemplate = {
      ...existingList[existingIndex],
      goal_usdc: input.goal_usdc,
      updated_at: now,
    };
    existingList[existingIndex] = updated;
    templateStore.set(input.creator_id, existingList);
    return { template: updated, isNew: false };
  }

  const template: TipGoalTemplate = {
    template_id: generateId(),
    creator_id: input.creator_id,
    title: input.title,
    goal_usdc: input.goal_usdc,
    created_at: now,
    updated_at: now,
  };
  templateStore.set(input.creator_id, [...existingList, template]);
  return { template, isNew: true };
}

/** Reset store — used in tests */
export function _resetStore(): void {
  templateStore.clear();
}
