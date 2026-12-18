/**
 * GET /api/routes-f/viewer-closed-caption-style
 *   Returns the viewer's closed caption style. Unset fields use the defaults.
 * PUT /api/routes-f/viewer-closed-caption-style
 *   Body: any of { font_size: small|medium|large, background: black|semi-transparent|none,
 *   text_color: white|yellow|green }. At least one field is required. The stored style is
 *   merged with the body. 400 for an unknown value or an empty body. 401 without a session.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifySession } from "@/lib/auth/verify-session";
import { validateBody } from "@/app/api/routes-f/_lib/validate";
import { getCaptionStyle, setCaptionStyle } from "./store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z
  .object({
    font_size: z.enum(["small", "medium", "large"], {
      message: "font_size must be small, medium or large",
    }),
    background: z.enum(["black", "semi-transparent", "none"], {
      message: "background must be black, semi-transparent or none",
    }),
    text_color: z.enum(["white", "yellow", "green"], {
      message: "text_color must be white, yellow or green",
    }),
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, "send at least one caption style field");

export async function GET(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) return session.response;
  return NextResponse.json(getCaptionStyle(session.userId));
}

export async function PUT(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  const parsed = await validateBody(req, bodySchema);
  if (parsed instanceof NextResponse) return parsed;

  return NextResponse.json(setCaptionStyle(session.userId, parsed.data));
}
