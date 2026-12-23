/**
 * /api/routes-f/clip-license-request
 *
 * POST — a viewer/brand requests a license to re-use a clip for a stated
 *        purpose. Rejects a second pending request from the same requester
 *        for the same clip.
 * GET  — fetch a request's current status (?request_id=).
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { validateBody, validateQuery } from "@/app/api/routes-f/_lib/validate";
import {
  createRequest,
  getRequest,
  DuplicatePendingRequestError,
  LicenseRequestNotFoundError,
} from "./store";
import type { LicenseRequestResponse } from "./types";

const createBodySchema = z.object({
  clip_id: z.string().min(1, "clip_id is required"),
  requester_id: z.string().min(1, "requester_id is required"),
  purpose: z.string().min(1, "purpose is required"),
});

const requestIdQuerySchema = z.object({
  request_id: z.string().min(1, "request_id is required"),
});

export async function POST(req: NextRequest): Promise<NextResponse> {
  const bodyResult = await validateBody(req, createBodySchema);
  if (bodyResult instanceof NextResponse) {
    return bodyResult;
  }
  const { clip_id, requester_id, purpose } = bodyResult.data;

  try {
    const request = createRequest(clip_id, requester_id, purpose);
    return NextResponse.json(
      {
        request_id: request.request_id,
        clip_id: request.clip_id,
        requester_id: request.requester_id,
        purpose: request.purpose,
        status: request.status,
        created_at: request.created_at,
      } as LicenseRequestResponse,
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof DuplicatePendingRequestError) {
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

  try {
    const request = getRequest(request_id);
    return NextResponse.json(request);
  } catch (error) {
    if (error instanceof LicenseRequestNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    throw error;
  }
}
