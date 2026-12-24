/**
 * GET /api/routes-f/moderation-mod-performance-report-export
 *   ?creator_id=<id>&from=<iso>&to=<iso>
 *
 * Exports a CSV performance report of a channel's moderator actions,
 * aggregated per moderator, over an optional [from, to] created_at range.
 * Reads from the same audit log that moderation-audit-log serves, so it
 * stays consistent with whatever is actually recorded there.
 *
 * Auth: caller must be signed in AND be a moderator or owner of
 * `creator_id` — same restriction as moderation-audit-log, since this
 * aggregates the same moderator-identifying data.
 *
 * Query params:
 *   creator_id — required. The channel whose moderators to report on.
 *   from       — optional. ISO date string; only entries at/after this are counted.
 *   to         — optional. ISO date string; only entries at/before this are counted.
 *
 * Response 200: text/csv, header row
 *   `moderator_id,bans,unbans,timeouts,message_deletes,appeals_resolved`
 *   then one row per moderator with at least one action in range, sorted by
 *   moderator_id.
 *
 * Error responses:
 *   400 — missing creator_id, or invalid from/to
 *   401 — unauthenticated
 *   403 — caller is not a moderator/owner of creator_id
 */
import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { modStore } from "@/app/api/routes-f/mod-team/route";
import { listAllAuditEntries } from "@/app/api/routes-f/moderation-audit-log/store";
import type { ModPerformanceRow } from "./types";

function storeKey(creator_id: string, viewer_id: string): string {
  return `${creator_id}:${viewer_id}`;
}

function isModerator(userId: string, creatorId: string): boolean {
  if (userId === creatorId) {
    return true;
  }
  return modStore.has(storeKey(creatorId, userId));
}

function isValidDate(value: string | null): boolean {
  return value === null || !Number.isNaN(Date.parse(value));
}

function csvField(value: string | number): string {
  const str = String(value);
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(rows: ModPerformanceRow[]): string {
  const header = ["moderator_id", "bans", "unbans", "timeouts", "message_deletes", "appeals_resolved"];
  const lines = [
    header,
    ...rows.map(r => [
      r.moderator_id,
      r.bans,
      r.unbans,
      r.timeouts,
      r.message_deletes,
      r.appeals_resolved,
    ]),
  ];
  return lines.map(row => row.map(csvField).join(",")).join("\r\n") + "\r\n";
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) {
    return session.response;
  }

  const { searchParams } = req.nextUrl;
  const creatorId = searchParams.get("creator_id");
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  if (!creatorId) {
    return NextResponse.json({ error: "creator_id is required" }, { status: 400 });
  }

  if (!isValidDate(from) || !isValidDate(to)) {
    return NextResponse.json(
      { error: "from and to must be valid ISO date strings" },
      { status: 400 }
    );
  }

  if (!isModerator(session.userId, creatorId)) {
    return NextResponse.json(
      { error: "Only moderators can export this channel's performance report." },
      { status: 403 }
    );
  }

  const entries = listAllAuditEntries({
    creator_id: creatorId,
    from: from ?? undefined,
    to: to ?? undefined,
  });

  const byModerator = new Map<string, ModPerformanceRow>();
  for (const entry of entries) {
    let row = byModerator.get(entry.moderator_id);
    if (!row) {
      row = {
        moderator_id: entry.moderator_id,
        bans: 0,
        unbans: 0,
        timeouts: 0,
        message_deletes: 0,
        appeals_resolved: 0,
      };
      byModerator.set(entry.moderator_id, row);
    }

    switch (entry.action) {
      case "ban":
        row.bans += 1;
        break;
      case "unban":
        row.unbans += 1;
        break;
      case "timeout":
        row.timeouts += 1;
        break;
      case "message_delete":
        row.message_deletes += 1;
        break;
      case "appeal_accept":
      case "appeal_reject":
        row.appeals_resolved += 1;
        break;
      default:
        break;
    }
  }

  const rows = [...byModerator.values()].sort((a, b) => a.moderator_id.localeCompare(b.moderator_id));
  const csv = toCsv(rows);
  const filename = `mod-performance-${creatorId}.csv`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
