import type { FanArtSubmission } from "./types";

const submissionsByStream = new Map<string, FanArtSubmission[]>();

export const MAX_SUBMISSIONS_PER_STREAM = 100;

let nextId = 1;

export function listSubmissions(streamId: string): FanArtSubmission[] {
  return submissionsByStream.get(streamId) ?? [];
}

export function isAtCapacity(streamId: string): boolean {
  return listSubmissions(streamId).length >= MAX_SUBMISSIONS_PER_STREAM;
}

export function addSubmission(input: {
  stream_id: string;
  submitter_id: string;
  image_url: string;
  caption: string | null;
}): FanArtSubmission {
  const submission: FanArtSubmission = {
    id: `fanart-${nextId++}`,
    stream_id: input.stream_id,
    submitter_id: input.submitter_id,
    image_url: input.image_url,
    caption: input.caption,
    submitted_at: new Date().toISOString(),
  };

  const existing = submissionsByStream.get(input.stream_id) ?? [];
  existing.push(submission);
  submissionsByStream.set(input.stream_id, existing);

  return submission;
}

export function clearAllSubmissions(): void {
  submissionsByStream.clear();
  nextId = 1;
}
