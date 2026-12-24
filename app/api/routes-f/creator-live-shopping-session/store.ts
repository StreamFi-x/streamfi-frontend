import type { LiveShoppingSession } from "./types";
import { sessionsByStream, nextSessionId } from "./seedData";

export class SessionAlreadyActiveError extends Error {}
export class SessionNotFoundError extends Error {}
export class NotSessionOwnerError extends Error {}

export function startSession(
  creatorId: string,
  streamId: string,
  title: string,
  now: string = new Date().toISOString()
): LiveShoppingSession {
  const existing = sessionsByStream.get(streamId);
  if (existing && existing.status === "active") {
    throw new SessionAlreadyActiveError(
      `stream '${streamId}' already has an active live shopping session`
    );
  }

  const session: LiveShoppingSession = {
    session_id: nextSessionId(),
    creator_id: creatorId,
    stream_id: streamId,
    title,
    status: "active",
    created_at: now,
    ended_at: null,
  };
  sessionsByStream.set(streamId, session);
  return session;
}

export function getActiveSession(streamId: string): LiveShoppingSession | null {
  const session = sessionsByStream.get(streamId);
  if (!session || session.status !== "active") {
    return null;
  }
  return session;
}

export function endSession(
  streamId: string,
  creatorId: string,
  now: string = new Date().toISOString()
): LiveShoppingSession {
  const session = sessionsByStream.get(streamId);
  if (!session || session.status !== "active") {
    throw new SessionNotFoundError(
      `stream '${streamId}' has no active live shopping session`
    );
  }
  if (session.creator_id !== creatorId) {
    throw new NotSessionOwnerError(
      `creator '${creatorId}' does not own the active session for stream '${streamId}'`
    );
  }
  session.status = "ended";
  session.ended_at = now;
  return session;
}
