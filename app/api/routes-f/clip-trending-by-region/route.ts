/**
 * GET /api/routes-f/clip-trending-by-region?region=<ISO 3166-1 alpha-2>&limit=<1..50, default 10>
 *
 * Public. Lists the clips with the most views in a region over the trailing 24 hours, most viewed
 * first (ties by clip id). 400 for an invalid region or limit.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { validateQuery } from "@/app/api/routes-f/_lib/validate";
import { trendingClipsByRegion } from "./store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({
  region: z.string().regex(/^[A-Z]{2}$/, "region must be a 2-letter uppercase ISO country code"),
  limit: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? 10 : Number(v)))
    .pipe(
      z
        .number()
        .int("limit must be an integer")
        .min(1, "limit must be at least 1")
        .max(50, "limit must be at most 50")
    ),
});

export async function GET(req: NextRequest) {
  const parsed = validateQuery(req, querySchema);
  if (parsed instanceof NextResponse) return parsed;
  const { region, limit } = parsed.data;

  return NextResponse.json({
    region,
    clips: trendingClipsByRegion(region, limit),
  });
}
