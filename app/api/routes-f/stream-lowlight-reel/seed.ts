import type { LastSession } from "./types";

// Each entry is the most recently ended live session for a given creator.
const LAST_SESSIONS: LastSession[] = [
  {
    creator_id: "creator-101",
    stream_id: "stream-ll-1",
    ended_at: "2026-08-20T21:00:00.000Z",
    duration_seconds: 400,
    chat_events: [
      // Busy opening (10 msgs)
      ...[5, 10, 15, 20, 25, 30, 35, 40, 45, 50].map((s) => ({ offset_seconds: s })),
      // 180s of total silence from 60s to 240s, then activity resumes
      ...[250, 255, 260, 270, 280, 300, 320, 340, 360, 380].map((s) => ({ offset_seconds: s })),
    ],
    tip_events: [{ offset_seconds: 20, amount_usdc: 10 }],
  },
  {
    creator_id: "creator-102",
    stream_id: "stream-ll-2",
    ended_at: "2026-08-21T18:30:00.000Z",
    duration_seconds: 200,
    // Evenly spaced every ~8s - no gap ever reaches the 30s dead-air threshold.
    chat_events: Array.from({ length: 25 }, (_, i) => ({ offset_seconds: i * 8 })),
    tip_events: [],
  },
  {
    creator_id: "creator-103",
    stream_id: "stream-ll-3",
    ended_at: "2026-08-22T14:00:00.000Z",
    duration_seconds: 120,
    chat_events: [],
    tip_events: [],
  },
];

export function getLastSessionForCreator(creatorId: string): LastSession | undefined {
  return LAST_SESSIONS.find((s) => s.creator_id === creatorId);
}
