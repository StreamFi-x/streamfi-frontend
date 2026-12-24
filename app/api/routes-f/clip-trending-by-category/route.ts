/**
 * GET /api/routes-f/clip-trending-by-category?category=gaming&window_hours=24
 *
 * Returns the most-viewed clips in a category created within the last
 * window_hours (default 24), sorted by view count descending. "Trending"
 * requires both recency and view count — an old viral clip does not
 * outrank a recent, less-viewed one if it falls outside the window.
 *
 * Query params:
 *   category      — required.
 *   window_hours  — optional. Positive integer, max 168 (7 days). Default 24.
 *
 * Response 200: { category, window_hours, clips: TrendingClip[] }
 *
 * Error responses:
 *   400 — missing category, or invalid/out-of-range window_hours
 */
import { NextRequest, NextResponse } from "next/server";
import { getTrendingByCategory } from "./store";

const MAX_WINDOW_HOURS = 168;
const DEFAULT_WINDOW_HOURS = 24;

export async function GET(req: NextRequest): Promise<NextResponse> {
  const { searchParams } = req.nextUrl;
  const category = searchParams.get("category");
  const windowHoursRaw = searchParams.get("window_hours");

  if (!category) {
    return NextResponse.json({ error: "category is required" }, { status: 400 });
  }

  let windowHours = DEFAULT_WINDOW_HOURS;
  if (windowHoursRaw !== null) {
    const parsed = Number(windowHoursRaw);
    if (!Number.isInteger(parsed) || parsed <= 0 || parsed > MAX_WINDOW_HOURS) {
      return NextResponse.json(
        { error: `window_hours must be a positive integer up to ${MAX_WINDOW_HOURS}` },
        { status: 400 }
      );
    }
    windowHours = parsed;
  }

  const trending = getTrendingByCategory(category, windowHours);

  return NextResponse.json({
    category,
    window_hours: windowHours,
    clips: trending.map(c => ({
      clip_id: c.clip_id,
      category: c.category,
      view_count: c.view_count,
      created_at: c.created_at,
    })),
  });
}
