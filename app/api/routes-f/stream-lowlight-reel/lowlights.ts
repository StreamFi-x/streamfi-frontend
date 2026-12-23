import type { LastSession, LowlightTimestamp } from "./types";

const MIN_GAP_SECONDS = 30;
const TOP_N = 5;

interface Gap {
  start: number;
  end: number;
  duration: number;
}

/**
 * Dead-air gaps: stretches between two consecutive chat/tip events (of any
 * kind) with no activity at all. Unlike highlight detection, this looks at
 * the raw silence between events rather than scoring fixed windows, since a
 * "lowlight" is defined by the absence of activity, not a low-but-nonzero
 * score.
 */
export function findGaps(session: LastSession): Gap[] {
  const offsets = [
    ...session.chat_events.map((e) => e.offset_seconds),
    ...session.tip_events.map((e) => e.offset_seconds),
  ].sort((a, b) => a - b);

  if (offsets.length < 2) {
    return [];
  }

  const gaps: Gap[] = [];
  for (let i = 1; i < offsets.length; i++) {
    const start = offsets[i - 1];
    const end = offsets[i];
    const duration = end - start;
    if (duration >= MIN_GAP_SECONDS) {
      gaps.push({ start, end, duration });
    }
  }

  return gaps;
}

function reason(gap: Gap): string {
  if (gap.duration >= 120) {return "extended dead air";}
  return "dead air";
}

export function detectLowlights(session: LastSession): LowlightTimestamp[] {
  const gaps = findGaps(session)
    .sort((a, b) => b.duration - a.duration)
    .slice(0, TOP_N)
    .sort((a, b) => a.start - b.start);

  return gaps.map((gap) => ({
    start_seconds: gap.start,
    end_seconds: gap.end,
    score: gap.duration,
    reason: reason(gap),
  }));
}
