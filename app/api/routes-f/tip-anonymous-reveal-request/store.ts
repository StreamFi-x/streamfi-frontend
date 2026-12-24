import type { RevealRequest } from "./types";

// In-memory store: request_id -> RevealRequest
const requestStore = new Map<string, RevealRequest>();

let nextId = 1;

export function generateId(): string {
  return `reveal-${nextId++}`;
}

export function hasPendingRequest(creator_id: string, viewer_id: string): boolean {
  return Array.from(requestStore.values()).some(
    (r) => r.creator_id === creator_id && r.viewer_id === viewer_id && r.status === "pending"
  );
}

export function createRequest(creator_id: string, viewer_id: string): RevealRequest {
  const request: RevealRequest = {
    request_id: generateId(),
    creator_id,
    viewer_id,
    status: "pending",
    created_at: new Date().toISOString(),
    resolved_at: null,
  };
  requestStore.set(request.request_id, request);
  return request;
}

export function getRequest(request_id: string): RevealRequest | undefined {
  return requestStore.get(request_id);
}

export function listPendingForViewer(viewer_id: string): RevealRequest[] {
  return Array.from(requestStore.values()).filter(
    (r) => r.viewer_id === viewer_id && r.status === "pending"
  );
}

export function resolveRequest(request_id: string, approve: boolean): RevealRequest {
  const existing = requestStore.get(request_id);
  if (!existing) {
    throw new Error(`Reveal request ${request_id} not found`);
  }
  const resolved: RevealRequest = {
    ...existing,
    status: approve ? "approved" : "denied",
    resolved_at: new Date().toISOString(),
  };
  requestStore.set(request_id, resolved);
  return resolved;
}

/** Reset store — used in tests */
export function _resetStore(): void {
  requestStore.clear();
  nextId = 1;
}
