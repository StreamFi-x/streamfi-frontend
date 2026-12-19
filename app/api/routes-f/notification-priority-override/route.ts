/**
 * GET /api/routes-f/notification-priority-override
 *   Returns the viewer's priority overrides keyed by category. Empty when none are set.
 * PUT /api/routes-f/notification-priority-override
 *   Body: { category: mention|payment|subscription|system, priority: low|normal|high }
 *   Sets one override. 400 for an unknown category or priority. 401 without a session.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifySession } from "@/lib/auth/verify-session";
import { validateBody } from "@/app/api/routes-f/_lib/validate";
import {
  NOTIFICATION_CATEGORIES,
  PRIORITIES,
  listOverrides,
  setOverride,
} from "./store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  category: z.enum(NOTIFICATION_CATEGORIES, {
    message: `category must be one of ${NOTIFICATION_CATEGORIES.join(", ")}`,
  }),
  priority: z.enum(PRIORITIES, {
    message: `priority must be one of ${PRIORITIES.join(", ")}`,
  }),
});

export async function GET(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) return session.response;
  return NextResponse.json({ overrides: listOverrides(session.userId) });
}

export async function PUT(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  const parsed = await validateBody(req, bodySchema);
  if (parsed instanceof NextResponse) return parsed;

  setOverride(session.userId, parsed.data.category, parsed.data.priority);
  return NextResponse.json({ overrides: listOverrides(session.userId) });
}
