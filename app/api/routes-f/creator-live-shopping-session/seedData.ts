import type { LiveShoppingSession } from "./types";

/** Keyed by stream_id — at most one active session per stream. */
export const sessionsByStream = new Map<string, LiveShoppingSession>([
  [
    "stream_ended_example",
    {
      session_id: "session_ended_1",
      creator_id: "creator_1",
      stream_id: "stream_ended_example",
      title: "Previous drop",
      status: "ended",
      created_at: "2026-01-01T00:00:00.000Z",
      ended_at: "2026-01-01T01:00:00.000Z",
    },
  ],
]);

let nextSessionNumber = 1;

export function nextSessionId(): string {
  return `session_${nextSessionNumber++}`;
}
