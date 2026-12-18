/**
 * GET /api/routes-f/viewer-timezone-preference
 *   Returns the signed-in viewer's time zone. Defaults to UTC when unset.
 * PUT /api/routes-f/viewer-timezone-preference
 *   Body: { timezone: IANA time zone name, e.g. "Europe/Dublin" }
 *   400 when the name is not a time zone this runtime knows. 401 without a session.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifySession } from "@/lib/auth/verify-session";
import { validateBody } from "@/app/api/routes-f/_lib/validate";
import { getTimezone, setTimezone } from "./store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function isKnownTimezone(name: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: name });
    return true;
  } catch {
    return false;
  }
}

const bodySchema = z.object({
  timezone: z
    .string()
    .min(1, "timezone is required")
    .max(64, "timezone must be at most 64 characters")
    .refine(isKnownTimezone, "timezone must be an IANA time zone name"),
});

export async function GET(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) return session.response;
  return NextResponse.json({ timezone: getTimezone(session.userId) });
}

export async function PUT(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  const parsed = await validateBody(req, bodySchema);
  if (parsed instanceof NextResponse) return parsed;

  setTimezone(session.userId, parsed.data.timezone);
  return NextResponse.json({ timezone: parsed.data.timezone });
}
