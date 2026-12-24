/**
 * GET /api/routes-f/stream-interactive-overlay-result?overlay_id=
 * Aggregated vote results for an interactive stream overlay: per-choice
 * vote counts and percentage share, plus the total vote count.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { validateQuery } from "@/app/api/routes-f/_lib/validate";
import { getOverlayResult, OverlayResultNotFoundError } from "./store";

const querySchema = z.object({
  overlay_id: z.string().min(1, "overlay_id is required"),
});

export async function GET(req: NextRequest): Promise<NextResponse> {
  const queryResult = validateQuery(req, querySchema);
  if (queryResult instanceof NextResponse) {
    return queryResult;
  }
  const { overlay_id } = queryResult.data;

  try {
    const result = getOverlayResult(overlay_id);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof OverlayResultNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    throw error;
  }
}
