import type { ProductTag } from "./types";
import { tagsBySession, nextTagId } from "./seedData";

const MAX_TAGS_PER_SESSION = 20;

export class TooManyTagsError extends Error {}
export class DuplicateProductTagError extends Error {}

export function addTag(
  sessionId: string,
  productId: string,
  productName: string,
  priceUsdc: number,
  now: string = new Date().toISOString()
): ProductTag {
  const existing = tagsBySession.get(sessionId) ?? [];

  if (existing.some(tag => tag.product_id === productId)) {
    throw new DuplicateProductTagError(
      `product '${productId}' is already tagged on session '${sessionId}'`
    );
  }

  if (existing.length >= MAX_TAGS_PER_SESSION) {
    throw new TooManyTagsError(
      `session '${sessionId}' already has the maximum of ${MAX_TAGS_PER_SESSION} tags`
    );
  }

  const tag: ProductTag = {
    tag_id: nextTagId(),
    session_id: sessionId,
    product_id: productId,
    product_name: productName,
    price_usdc: priceUsdc,
    created_at: now,
  };

  tagsBySession.set(sessionId, [...existing, tag]);
  return tag;
}

export function listTags(sessionId: string): ProductTag[] {
  return tagsBySession.get(sessionId) ?? [];
}
