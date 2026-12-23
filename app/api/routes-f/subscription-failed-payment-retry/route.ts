/**
 * GET /api/routes-f/subscription-failed-payment-retry?subscription_id=XXX
 *   Returns the current retry state for a subscription's failed payment
 *   (attempts so far, next scheduled retry, whether retries are exhausted).
 *
 *   Response 200: PaymentRetryState, or a zeroed state if no retry has been
 *   recorded yet.
 *
 * POST /api/routes-f/subscription-failed-payment-retry
 *   Records a new failed-payment retry attempt for a subscription, applying
 *   exponential backoff (1h, 6h, 24h) up to MAX_RETRY_ATTEMPTS. The caller
 *   must own the subscription being retried.
 *
 *   Body: { subscription_id }
 *
 *   Response 200: PaymentRetryState
 *
 *   Error responses:
 *     400 — missing/invalid subscription_id, or retries already exhausted
 *     401 — unauthenticated
 *     403 — caller does not own this subscription
 *     404 — subscription not found
 */
import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { subscriptions } from "@/app/api/routes-f/subscriptions/route";
import type { RetryPaymentBody } from "./types";
import { getRetryState, recordRetryAttempt } from "./store";

export async function GET(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) {
    return session.response;
  }

  const subscriptionId = req.nextUrl.searchParams.get("subscription_id");
  if (!subscriptionId) {
    return NextResponse.json({ error: "subscription_id is required" }, { status: 400 });
  }

  const subscription = subscriptions.get(subscriptionId);
  if (!subscription) {
    return NextResponse.json({ error: "Subscription not found" }, { status: 404 });
  }

  if (subscription.subscriber_id !== session.userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const state = getRetryState(subscriptionId) ?? {
    subscription_id: subscriptionId,
    attempts: 0,
    last_attempted_at: "",
    next_retry_at: null,
    exhausted: false,
  };

  return NextResponse.json(state);
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) {
    return session.response;
  }

  let body: RetryPaymentBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { subscription_id } = body;
  if (!subscription_id || typeof subscription_id !== "string") {
    return NextResponse.json({ error: "subscription_id is required" }, { status: 400 });
  }

  const subscription = subscriptions.get(subscription_id);
  if (!subscription) {
    return NextResponse.json({ error: "Subscription not found" }, { status: 404 });
  }

  if (subscription.subscriber_id !== session.userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const existing = getRetryState(subscription_id);
  if (existing?.exhausted) {
    return NextResponse.json(
      { error: "Retry attempts exhausted for this subscription" },
      { status: 400 }
    );
  }

  const state = recordRetryAttempt(subscription_id);

  return NextResponse.json(state);
}
