/**
 * GET /api/routes-f/viewer-closed-caption-language
 *   Returns the viewer's caption language and whether captions are on. Defaults: en, enabled.
 * PUT /api/routes-f/viewer-closed-caption-language
 *   Body: { language?: BCP 47 tag such as "en" or "pt-BR", enabled?: boolean }.
 *   At least one field is required. The stored value is merged with the body.
 *   400 for a malformed tag or an empty body. 401 without a session.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifySession } from "@/lib/auth/verify-session";
import { validateBody } from "@/app/api/routes-f/_lib/validate";
import { getCaptionLanguage, setCaptionLanguage } from "./store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LANGUAGE_TAG = /^[a-z]{2,3}(-[A-Z]{2})?$/;

const bodySchema = z
  .object({
    language: z
      .string()
      .max(10, "language must be at most 10 characters")
      .regex(LANGUAGE_TAG, "language must be a tag such as en or pt-BR"),
    enabled: z.boolean({ message: "enabled must be true or false" }),
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, "send at least one caption language field");

export async function GET(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) return session.response;
  return NextResponse.json(getCaptionLanguage(session.userId));
}

export async function PUT(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  const parsed = await validateBody(req, bodySchema);
  if (parsed instanceof NextResponse) return parsed;

  return NextResponse.json(setCaptionLanguage(session.userId, parsed.data));
}
