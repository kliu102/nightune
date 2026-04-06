import {
  detectSleepOnset,
  shouldShowMorningPrompt,
} from '../src/services/sleepDetection';
import type { PlaybackEventRow } from '../src/db/queries';

function makeEvent(
  contentId: number,
  timestamp: string,
  eventType: string = 'play',
): PlaybackEventRow {
  return {
    id: Math.random(),
    content_id: contentId,
    event_type: eventType as PlaybackEventRow['event_type'],
    position_seconds: 0,
    timestamp,
  };
}

describe('detectSleepOnset', () => {
  it('detects an 8-hour gap as sleep', () => {
    const events = [
      makeEvent(1, '2024-01-01T22:00:00Z', 'play'),
      makeEvent(1, '2024-01-01T22:30:00Z', 'stop'),
      makeEvent(1, '2024-01-02T07:00:00Z', 'play'),
    ];
    // Set "now" to just after the last event so gap-to-now is small
    const now = new Date('2024-01-02T07:01:00Z').getTime();
    const result = detectSleepOnset(events, now);
    expect(result).not.toBeNull();
    expect(result!.sleepOnsetTime).toBe('2024-01-01T22:30:00Z');
    expect(result!.lastContentId).toBe(1);
    expect(result!.gapDurationMs).toBeGreaterThanOrEqual(8 * 60 * 60 * 1000);
  });

  it('ignores a 5-hour gap (below threshold)', () => {
    const events = [
      makeEvent(1, '2024-01-01T22:00:00Z', 'play'),
      makeEvent(1, '2024-01-01T22:30:00Z', 'stop'),
      makeEvent(1, '2024-01-02T03:30:00Z', 'play'),
    ];
    const now = new Date('2024-01-02T03:31:00Z').getTime();
    const result = detectSleepOnset(events, now);
    expect(result).toBeNull();
  });

  it('returns null with no events', () => {
    const result = detectSleepOnset([]);
    expect(result).toBeNull();
  });

  it('picks the longest gap when multiple gaps exist', () => {
    const events = [
      makeEvent(1, '2024-01-01T10:00:00Z', 'play'),
      makeEvent(1, '2024-01-01T10:30:00Z', 'stop'),
      // 7-hour gap
      makeEvent(2, '2024-01-01T17:30:00Z', 'play'),
      makeEvent(2, '2024-01-01T22:00:00Z', 'stop'),
      // 9-hour gap (longer)
      makeEvent(3, '2024-01-02T07:00:00Z', 'play'),
    ];
    const now = new Date('2024-01-02T07:01:00Z').getTime();
    const result = detectSleepOnset(events, now);
    expect(result).not.toBeNull();
    expect(result!.sleepOnsetTime).toBe('2024-01-01T22:00:00Z');
    expect(result!.lastContentId).toBe(2);
  });

  it('detects correct onset when user paused and resumed before sleeping', () => {
    const events = [
      makeEvent(1, '2024-01-01T21:00:00Z', 'play'),
      makeEvent(1, '2024-01-01T21:15:00Z', 'pause'),
      makeEvent(1, '2024-01-01T21:45:00Z', 'play'),  // resumed 30 min later
      makeEvent(1, '2024-01-01T22:30:00Z', 'stop'),   // final stop
      // 8.5 hour gap, then morning
      makeEvent(1, '2024-01-02T07:00:00Z', 'play'),
    ];
    const now = new Date('2024-01-02T07:01:00Z').getTime();
    const result = detectSleepOnset(events, now);
    expect(result).not.toBeNull();
    expect(result!.sleepOnsetTime).toBe('2024-01-01T22:30:00Z');
  });
});

describe('shouldShowMorningPrompt', () => {
  it('returns false with null timestamp', () => {
    expect(shouldShowMorningPrompt(null)).toBe(false);
  });

  it('returns true when last event was 7 hours ago', () => {
    const sevenHoursAgo = new Date(
      Date.now() - 7 * 60 * 60 * 1000,
    ).toISOString();
    expect(shouldShowMorningPrompt(sevenHoursAgo)).toBe(true);
  });

  it('returns false when last event was 2 hours ago', () => {
    const twoHoursAgo = new Date(
      Date.now() - 2 * 60 * 60 * 1000,
    ).toISOString();
    expect(shouldShowMorningPrompt(twoHoursAgo)).toBe(false);
  });
});
