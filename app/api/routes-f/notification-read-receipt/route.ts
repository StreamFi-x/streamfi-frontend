/**
 * GET  /api/routes-f/notification-read-receipt
 * POST /api/routes-f/notification-read-receipt
 *
 * Read-receipt endpoint for a user's notifications.
 *
 * GET:
 *   - With ?notification_id=<uuid>: returns the read state for that notification.
 *   - Without a query param: returns the user's total and unread notification counts.
 *
 * POST:
 *   Body: { notification_ids?: string[], all?: boolean }
 *   Marks the given notifications (or all unread notifications) as read.
 *   Returns { updated_count, unread_count }.
 *
 * All operations are scoped to the authenticated session user; clients cannot
 * read or mutate another user's notifications.
 */
import { NextRequest, NextResponse } from "next/server";
import { sql } from "@vercel/postgres";
import { z } from "zod";
import { validateBody, validateQuery } from "@/app/api/routes-f/_lib/validate";
import { verifySession } from "@/lib/auth/verify-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const getQuerySchema = z.object({
  notification_id: z.string().uuid("notification_id must be a valid UUID").optional(),
});

const postBodySchema = z
  .object({
    notification_ids: z
      .array(z.string().uuid("notification_ids must contain valid UUIDs"))
      .min(1, "notification_ids must be a non-empty array")
      .max(100, "notification_ids cannot contain more than 100 items")
      .optional(),
    all: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.all === true ||
      (Array.isArray(data.notification_ids) && data.notification_ids.length > 0),
    { message: "Provide notification_ids (non-empty array) or all=true" }
  );

export async function GET(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) {
    return session.response;
  }

  const { searchParams } = new URL(req.url);
  const queryResult = validateQuery(searchParams, getQuerySchema);
  if (queryResult instanceof NextResponse) {
    return queryResult;
  }

  const { notification_id } = queryResult.data;

  try {
    if (notification_id) {
      const { rows } = await sql<{ id: string; is_read: boolean }>`
        SELECT id, is_read
        FROM notifications
        WHERE id = ${notification_id}::uuid
          AND user_id = ${session.userId}::uuid
        LIMIT 1
      `;

      if (rows.length === 0) {
        return NextResponse.json(
          { error: "Notification not found" },
          { status: 404 }
        );
      }

      return NextResponse.json({
        notification_id: rows[0].id,
        read: rows[0].is_read,
      });
    }

    const { rows } = await sql<{ total_count: number; unread_count: number }>`
      SELECT
        COUNT(*)::int AS total_count,
        COUNT(*) FILTER (WHERE is_read = false)::int AS unread_count
      FROM notifications
      WHERE user_id = ${session.userId}::uuid
    `;

    return NextResponse.json({
      total_count: rows[0]?.total_count ?? 0,
      unread_count: rows[0]?.unread_count ?? 0,
    });
  } catch (error) {
    console.error("[routes-f/notification-read-receipt] GET error:", error);
    return NextResponse.json(
      { error: "Failed to fetch notification read receipt" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) {
    return session.response;
  }

  const bodyResult = await validateBody(req, postBodySchema);
  if (bodyResult instanceof NextResponse) {
    return bodyResult;
  }

  const { notification_ids, all } = bodyResult.data;

  try {
    const updateResult =
      all === true
        ? await sql<{ id: string }>`
            UPDATE notifications
            SET is_read = true
            WHERE user_id = ${session.userId}::uuid
              AND is_read = false
            RETURNING id
          `
        : await sql<{ id: string }>`
            UPDATE notifications
            SET is_read = true
            WHERE user_id = ${session.userId}::uuid
              AND is_read = false
              AND id = ANY(${(notification_ids ?? []) as unknown as string}::uuid[])
            RETURNING id
          `;

    const updated_count = updateResult.rowCount ?? updateResult.rows.length;

    const countResult = await sql<{ unread_count: number }>`
      SELECT COUNT(*)::int AS unread_count
      FROM notifications
      WHERE user_id = ${session.userId}::uuid
        AND is_read = false
    `;

    return NextResponse.json({
      updated_count,
      unread_count: countResult.rows[0]?.unread_count ?? 0,
    });
  } catch (error) {
    console.error("[routes-f/notification-read-receipt] POST error:", error);
    return NextResponse.json(
      { error: "Failed to update notification read receipt" },
      { status: 500 }
    );
  }
}
