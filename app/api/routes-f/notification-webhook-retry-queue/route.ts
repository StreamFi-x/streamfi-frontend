/**
 * /api/routes-f/notification-webhook-retry-queue
 *
 * POST  — enqueue a notification webhook delivery for retry handling.
 * PUT   — attempt the next delivery for a queued entry; on failure it is
 *         rescheduled with exponential backoff up to MAX_ATTEMPTS, after
 *         which it is marked "failed" permanently.
 * GET   — fetch a queue entry's current state (?id=).
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { validateBody, validateQuery } from "@/app/api/routes-f/_lib/validate";
import {
  enqueue,
  attemptDelivery,
  getEntry,
  RetryQueueEntryNotFoundError,
  RetryQueueEntryTerminalError,
} from "./store";

const enqueueBodySchema = z.object({
  webhook_url: z.string().url("webhook_url must be a valid URL"),
  event_type: z.string().min(1, "event_type is required"),
  payload: z.record(z.unknown()),
});

const retryBodySchema = z.object({
  id: z.string().min(1, "id is required"),
});

const idQuerySchema = z.object({
  id: z.string().min(1, "id is required"),
});

export async function POST(req: NextRequest): Promise<NextResponse> {
  const bodyResult = await validateBody(req, enqueueBodySchema);
  if (bodyResult instanceof NextResponse) {
    return bodyResult;
  }
  const { webhook_url, event_type, payload } = bodyResult.data;

  const entry = enqueue(webhook_url, event_type, payload);
  return NextResponse.json(entry, { status: 201 });
}

export async function PUT(req: NextRequest): Promise<NextResponse> {
  const bodyResult = await validateBody(req, retryBodySchema);
  if (bodyResult instanceof NextResponse) {
    return bodyResult;
  }
  const { id } = bodyResult.data;

  try {
    const entry = await attemptDelivery(id);
    return NextResponse.json(entry);
  } catch (error) {
    if (error instanceof RetryQueueEntryNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof RetryQueueEntryTerminalError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    throw error;
  }
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const queryResult = validateQuery(req, idQuerySchema);
  if (queryResult instanceof NextResponse) {
    return queryResult;
  }
  const { id } = queryResult.data;

  try {
    const entry = getEntry(id);
    return NextResponse.json(entry);
  } catch (error) {
    if (error instanceof RetryQueueEntryNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    throw error;
  }
}
