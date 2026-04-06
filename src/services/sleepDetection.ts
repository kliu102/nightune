import type { PlaybackEventRow } from '../db/queries';

const SLEEP_GAP_THRESHOLD_MS = 6 * 60 * 60 * 1000; // 6 hours

export interface SleepOnsetResult {
  sleepOnsetTime: string;
  lastContentId: number;
  gapDurationMs: number;
}

export function detectSleepOnset(
  events: PlaybackEventRow[],
  now?: number,
): SleepOnsetResult | null {
  if (events.length === 0) return null;

  const currentTime = now ?? Date.now();
  let longestGap: SleepOnsetResult | null = null;

  for (let i = 0; i < events.length - 1; i++) {
    const current = new Date(events[i].timestamp).getTime();
    const next = new Date(events[i + 1].timestamp).getTime();
    const gap = next - current;

    if (gap >= SLEEP_GAP_THRESHOLD_MS) {
      if (!longestGap || gap > longestGap.gapDurationMs) {
        longestGap = {
          sleepOnsetTime: events[i].timestamp,
          lastContentId: events[i].content_id,
          gapDurationMs: gap,
        };
      }
    }
  }

  // Also check gap from last event to now
  const lastEvent = events[events.length - 1];
  const lastTime = new Date(lastEvent.timestamp).getTime();
  const gapToNow = currentTime - lastTime;

  if (gapToNow >= SLEEP_GAP_THRESHOLD_MS) {
    if (!longestGap || gapToNow > longestGap.gapDurationMs) {
      longestGap = {
        sleepOnsetTime: lastEvent.timestamp,
        lastContentId: lastEvent.content_id,
        gapDurationMs: gapToNow,
      };
    }
  }

  return longestGap;
}

export function shouldShowMorningPrompt(
  lastEventTimestamp: string | null,
): boolean {
  if (!lastEventTimestamp) return false;
  const lastTime = new Date(lastEventTimestamp).getTime();
  const gap = Date.now() - lastTime;
  return gap >= SLEEP_GAP_THRESHOLD_MS;
}
