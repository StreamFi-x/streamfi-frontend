/**
 * /api/routes-f/creator-live-shopping-product-tag
 *
 * POST — tag a product onto a live shopping session so viewers can see it
 *        as purchasable while the stream is live.
 * GET  — list every product tag on a session (?session_id=).
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { validateBody, validateQuery } from "@/app/api/routes-f/_lib/validate";
import { addTag, listTags, TooManyTagsError, DuplicateProductTagError } from "./store";
import type { CreateTagResponse } from "./types";

const createTagBodySchema = z.object({
  session_id: z.string().min(1, "session_id is required"),
  product_id: z.string().min(1, "product_id is required"),
  product_name: z.string().min(1, "product_name is required"),
  price_usdc: z.number().nonnegative("price_usdc must be >= 0"),
});

const sessionQuerySchema = z.object({
  session_id: z.string().min(1, "session_id is required"),
});

export async function POST(req: NextRequest): Promise<NextResponse> {
  const bodyResult = await validateBody(req, createTagBodySchema);
  if (bodyResult instanceof NextResponse) {
    return bodyResult;
  }
  const { session_id, product_id, product_name, price_usdc } = bodyResult.data;

  try {
    const tag = addTag(session_id, product_id, product_name, price_usdc);
    return NextResponse.json({
      tag_id: tag.tag_id,
      session_id: tag.session_id,
      product_id: tag.product_id,
      product_name: tag.product_name,
      price_usdc: tag.price_usdc,
      created_at: tag.created_at,
    } as CreateTagResponse);
  } catch (error) {
    if (error instanceof DuplicateProductTagError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof TooManyTagsError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const queryResult = validateQuery(req, sessionQuerySchema);
  if (queryResult instanceof NextResponse) {
    return queryResult;
  }
  const { session_id } = queryResult.data;

  return NextResponse.json({ session_id, tags: listTags(session_id) });
}
