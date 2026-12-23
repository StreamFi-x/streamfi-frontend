/**
 * GET /api/routes-f/stream-fan-art-submission-approve?stream_id=<id>&creator_id=<id>
 *
 * Lists a stream's fan art submissions (see ../stream-fan-art-submission)
 * along with each one's moderation status. Creator-only.
 *
 * POST /api/routes-f/stream-fan-art-submission-approve
 * Body: { creator_id, stream_id, submission_id, status: "approved" | "rejected" }
 *
 * Approves or rejects one pending submission before it's shown publicly.
 * Creator-only.
 */
import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { listSubmissions } from "../stream-fan-art-submission/store";
import { getStatus, setStatus } from "./store";
import type {
  ApproveSubmissionBody,
  GetSubmissionApprovalsResponse,
  SubmissionWithStatus,
} from "./types";

export async function GET(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) {return session.response;}

  const { searchParams } = new URL(req.url);
  const stream_id = searchParams.get("stream_id");
  const creator_id = searchParams.get("creator_id");

  if (!stream_id) {
    return NextResponse.json({ error: "stream_id is required" }, { status: 400 });
  }
  if (!creator_id) {
    return NextResponse.json({ error: "creator_id is required" }, { status: 400 });
  }
  if (session.userId !== creator_id) {
    return NextResponse.json(
      { error: "only the creator can view submission approvals for their own stream" },
      { status: 403 }
    );
  }

  const submissions: SubmissionWithStatus[] = listSubmissions(stream_id).map((s) => ({
    ...s,
    status: getStatus(s.id),
  }));

  return NextResponse.json({ stream_id, submissions } satisfies GetSubmissionApprovalsResponse);
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) {return session.response;}

  let body: ApproveSubmissionBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid JSON body" }, { status: 400 });
  }

  const { creator_id, stream_id, submission_id, status } = body;

  if (!creator_id || typeof creator_id !== "string") {
    return NextResponse.json({ error: "creator_id is required" }, { status: 400 });
  }
  if (!stream_id || typeof stream_id !== "string") {
    return NextResponse.json({ error: "stream_id is required" }, { status: 400 });
  }
  if (!submission_id || typeof submission_id !== "string") {
    return NextResponse.json({ error: "submission_id is required" }, { status: 400 });
  }
  if (status !== "approved" && status !== "rejected") {
    return NextResponse.json(
      { error: 'status must be "approved" or "rejected"' },
      { status: 400 }
    );
  }
  if (session.userId !== creator_id) {
    return NextResponse.json(
      { error: "only the creator can approve submissions for their own stream" },
      { status: 403 }
    );
  }

  const submission = listSubmissions(stream_id).find((s) => s.id === submission_id);
  if (!submission) {
    return NextResponse.json(
      { error: `no submission found with id: ${submission_id} on stream: ${stream_id}` },
      { status: 404 }
    );
  }

  setStatus(submission_id, status);

  return NextResponse.json({
    ...submission,
    status,
  } satisfies SubmissionWithStatus);
}
