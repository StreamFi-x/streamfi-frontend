import type { ProductTag } from "./types";

/** Keyed by session_id — every tag ever added to that live shopping session. */
export const tagsBySession = new Map<string, ProductTag[]>([
  [
    "session_seeded_1",
    [
      {
        tag_id: "tag_seeded_1",
        session_id: "session_seeded_1",
        product_id: "product_1",
        product_name: "Limited hoodie",
        price_usdc: 45,
        created_at: "2026-01-01T00:00:00.000Z",
      },
    ],
  ],
]);

let nextTagNumber = 1;

export function nextTagId(): string {
  return `tag_${nextTagNumber++}`;
}
