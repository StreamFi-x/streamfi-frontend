/**
 * GET /api/routes-f/viewer-achievement-catalog?category=<category>
 *
 * Returns the full catalog of achievement definitions viewers can unlock
 * (see ../viewer-achievement-unlock). Public, read-only reference data —
 * no auth required, matching ../stream-lowlight-reel's public-GET pattern.
 */
import { NextRequest, NextResponse } from "next/server";
import { listAchievements } from "./seed";
import type { AchievementCategory, GetAchievementCatalogResponse } from "./types";

const VALID_CATEGORIES: AchievementCategory[] = ["chat", "tipping", "loyalty", "community"];

export async function GET(req: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category") ?? undefined;

  if (category && !VALID_CATEGORIES.includes(category as AchievementCategory)) {
    return NextResponse.json(
      { error: `category must be one of: ${VALID_CATEGORIES.join(", ")}` },
      { status: 400 }
    );
  }

  return NextResponse.json({
    achievements: listAchievements(category),
  } satisfies GetAchievementCatalogResponse);
}
