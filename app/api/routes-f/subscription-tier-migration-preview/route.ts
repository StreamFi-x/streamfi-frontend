/**
 * POST /api/routes-f/subscription-tier-migration-preview
 * Body: { creator_id, current_tier_id, target_tier_id }
 *
 * Previews what changes for a subscriber migrating from one tier to another
 * on the same channel: direction (upgrade/downgrade/lateral), the price
 * difference, and which benefits are gained or lost. Does not charge or
 * change anything — read-only preview, no proration math (that's handled
 * by subscription-upgrade-proration).
 */
import { NextRequest, NextResponse } from "next/server";
import { getTier } from "./seedData";
import { buildMigrationPreview } from "./preview";
import type { MigrationPreviewRequest, MigrationPreviewResponse } from "./types";

export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: Partial<MigrationPreviewRequest>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { creator_id, current_tier_id, target_tier_id } = body;

  if (!creator_id || typeof creator_id !== "string") {
    return NextResponse.json({ error: "creator_id is required" }, { status: 400 });
  }
  if (!current_tier_id || typeof current_tier_id !== "string") {
    return NextResponse.json({ error: "current_tier_id is required" }, { status: 400 });
  }
  if (!target_tier_id || typeof target_tier_id !== "string") {
    return NextResponse.json({ error: "target_tier_id is required" }, { status: 400 });
  }
  if (current_tier_id === target_tier_id) {
    return NextResponse.json(
      { error: "current_tier_id and target_tier_id must be different" },
      { status: 400 }
    );
  }

  const current = getTier(creator_id, current_tier_id);
  if (!current) {
    return NextResponse.json({ error: `Unknown current_tier_id "${current_tier_id}"` }, { status: 404 });
  }
  const target = getTier(creator_id, target_tier_id);
  if (!target) {
    return NextResponse.json({ error: `Unknown target_tier_id "${target_tier_id}"` }, { status: 404 });
  }

  const preview = buildMigrationPreview(current, target);

  return NextResponse.json({
    creator_id,
    current_tier_id,
    target_tier_id,
    ...preview,
  } satisfies MigrationPreviewResponse);
}
