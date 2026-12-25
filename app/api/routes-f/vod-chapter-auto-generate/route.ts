/**
 * POST /api/routes-f/vod-chapter-auto-generate
 *   body: { vod_id }
 *   → Enqueues automatic chapter generation for a VOD. Returns immediately
 *     with a job_id; the caller polls GET to track completion. Authenticated;
 *     caller must own the VOD.
 *
 * GET /api/routes-f/vod-chapter-auto-generate?job_id=<id>
 *   → Returns job status and chapters once complete.
 *
 * Authentication: POST requires VOD ownership. GET is public so the player
 * can display chapters without authentication.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifySession } from "@/lib/auth/verify-session";
import { validateBody, validateQuery } from "@/app/api/routes-f/_lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type JobStatus = "queued" | "processing" | "done" | "failed";

export interface Chapter {
  index: number;
  title: string;
  start_seconds: number;
  end_seconds: number | null;
}

export interface ChapterJob {
  job_id: string;
  vod_id: string;
  owner_id: string;
  status: JobStatus;
  queued_at: string;
  completed_at: string | null;
  chapters: Chapter[];
  error: string | null;
}

// Exported so tests can reset between runs.
export const jobs = new Map<string, ChapterJob>();
export const vodOwners = new Map<string, string>();

// Simulated processing delay (ms) — in tests this is advanced via fake timers.
const PROCESSING_DELAY_MS = 5_000;

// ---------------------------------------------------------------------------
// Validation schemas
// ---------------------------------------------------------------------------

const postSchema = z.object({
  vod_id: z.string().uuid(),
});

const getQuerySchema = z.object({
  job_id: z.string().min(1),
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function generateJobId(): string {
  return `chap-${crypto.randomUUID()}`;
}

/** Deterministic mock chapters based on vod_id — no real ML needed in tests. */
function mockChapters(vodId: string): Chapter[] {
  return [
    { index: 0, title: "Introduction",    start_seconds: 0,    end_seconds: 120  },
    { index: 1, title: "Main Content",    start_seconds: 120,  end_seconds: 600  },
    { index: 2, title: "Q&A",             start_seconds: 600,  end_seconds: null },
  ];
}

function resolveJob(job: ChapterJob): ChapterJob {
  if (
    job.status === "queued" &&
    Date.now() - new Date(job.queued_at).getTime() >= PROCESSING_DELAY_MS
  ) {
    return {
      ...job,
      status: "done",
      completed_at: new Date().toISOString(),
      chapters: mockChapters(job.vod_id),
    };
  }
  return job;
}

// ---------------------------------------------------------------------------
// Route handlers
// ---------------------------------------------------------------------------

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  const bodyResult = await validateBody(req, postSchema);
  if (bodyResult instanceof NextResponse) return bodyResult;
  const { vod_id } = bodyResult.data;

  // Ownership check
  const ownerId = vodOwners.get(vod_id);
  if (ownerId && ownerId !== session.userId) {
    return NextResponse.json(
      { error: "Forbidden: you do not own this VOD" },
      { status: 403 }
    );
  }

  // Register ownership on first request
  if (!ownerId) {
    vodOwners.set(vod_id, session.userId);
  }

  // Prevent duplicate in-flight jobs
  for (const job of jobs.values()) {
    if (job.vod_id === vod_id && (job.status === "queued" || job.status === "processing")) {
      return NextResponse.json(
        { error: "A chapter generation job is already in progress", job_id: job.job_id },
        { status: 409 }
      );
    }
  }

  const job: ChapterJob = {
    job_id: generateJobId(),
    vod_id,
    owner_id: session.userId,
    status: "queued",
    queued_at: new Date().toISOString(),
    completed_at: null,
    chapters: [],
    error: null,
  };

  jobs.set(job.job_id, job);

  return NextResponse.json(
    { job_id: job.job_id, status: job.status, vod_id },
    { status: 202 }
  );
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const result = validateQuery(req, getQuerySchema);
  if (result instanceof NextResponse) return result;
  const { job_id } = result.data;

  const job = jobs.get(job_id);
  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }

  const resolved = resolveJob(job);
  jobs.set(job_id, resolved);

  return NextResponse.json({
    job_id: resolved.job_id,
    vod_id: resolved.vod_id,
    status: resolved.status,
    queued_at: resolved.queued_at,
    completed_at: resolved.completed_at,
    chapters: resolved.chapters,
    error: resolved.error,
  });
}
