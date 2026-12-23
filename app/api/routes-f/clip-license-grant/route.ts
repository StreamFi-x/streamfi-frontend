/**
 * /api/routes-f/clip-license-grant
 *
 * POST — the clip's rights-holder grants or denies a pending license
 *        request. Rejects a second decision on the same request_id.
 * GET  — fetch the decision already made for a request (?request_id=).
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { validateBody, validateQuery } from "@/app/api/routes-f/_lib/validate";
import { decideLicense, getDecision, AlreadyDecidedError } from "./store";
import type { LicenseGrantResponse } from "./types";

const decideBodySchema = z.object({
  request_id: z.string().min(1, "request_id is required"),
  clip_id: z.string().min(1, "clip_id is required"),
  decision: z.enum(["granted", "denied"]),
  granted_by: z.string().min(1, "granted_by is required"),
});

const requestIdQuerySchema = z.object({
  request_id: z.string().min(1, "request_id is required"),
});

export async function POST(req: NextRequest): Promise<NextResponse> {
  const bodyResult = await validateBody(req, decideBodySchema);
  if (bodyResult instanceof NextResponse) {
    return bodyResult;
  }
  const { request_id, clip_id, decision, granted_by } = bodyResult.data;

  try {
    const grant = decideLicense(request_id, clip_id, decision, granted_by);
    return NextResponse.json(grant as LicenseGrantResponse);
  } catch (error) {
    if (error instanceof AlreadyDecidedError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    throw error;
  }
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const queryResult = validateQuery(req, requestIdQuerySchema);
  if (queryResult instanceof NextResponse) {
    return queryResult;
  }
  const { request_id } = queryResult.data;

  const decision = getDecision(request_id);
  if (!decision) {
    return NextResponse.json(
      { error: `no decision recorded for request '${request_id}'` },
      { status: 404 }
    );
  }
  return NextResponse.json(decision);
}
