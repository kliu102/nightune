import { scoreContent, rankContent } from '../src/services/recommendation';
import type { ContentRow, PlaybackEventRow, SleepSessionRow } from '../src/db/queries';

function makeContent(id: number, duration: number = 3600): ContentRow {
  return {
    id,
    source_id: 1,
    external_id: String(id),
    title: `Track ${id}`,
    category: 'rain',
    duration_seconds: duration,
    preview_url: `https://example.com/${id}.mp3`,
    metadata: null,
    added_at: '2024-01-01T00:00:00Z',
  };
}

function makeEvent(
  contentId: number,
  eventType: string,
  timestamp: string,
  position: number = 0,
): PlaybackEventRow {
  return {
    id: Math.random(),
    content_id: contentId,
    event_type: eventType as PlaybackEventRow['event_type'],
    position_seconds: position,
    timestamp,
  };
}

function makeSession(
  contentId: number,
  rating: number | null,
): SleepSessionRow {
  return {
    id: Math.random(),
    date: '2024-01-01',
    sleep_onset_time: null,
    last_content_id: contentId,
    rating,
    notes: null,
    created_at: '2024-01-01T08:00:00Z',
  };
}

describe('scoreContent', () => {
  it('calculates a positive score for played content', () => {
    const content = makeContent(1, 3600);
    const events = [
      makeEvent(1, 'play', '2024-01-01T22:00:00Z'),
      makeEvent(1, 'stop', '2024-01-01T22:30:00Z'),
    ];
    const sessions = [makeSession(1, 4)];
    const score = scoreContent(content, events, sessions);
    expect(score).toBeGreaterThan(0);
  });

  it('returns 0 for content never played', () => {
    const content = makeContent(1, 3600);
    const score = scoreContent(content, [], []);
    expect(score).toBe(0);
  });

  it('uses default rating of 3 for unrated content', () => {
    const content = makeContent(1, 3600);
    const events = [
      makeEvent(1, 'play', new Date().toISOString()),
      makeEvent(
        1,
        'stop',
        new Date(Date.now() + 1800000).toISOString(),
      ),
    ];
    const scoreUnrated = scoreContent(content, events, []);
    const scoreRated3 = scoreContent(content, events, [makeSession(1, 3)]);
    // Both should use rating of 3
    expect(Math.abs(scoreUnrated - scoreRated3)).toBeLessThan(0.01);
  });

  it('applies recency decay for old content', () => {
    const content = makeContent(1, 3600);
    const recentEvents = [
      makeEvent(1, 'play', new Date().toISOString()),
      makeEvent(1, 'stop', new Date(Date.now() + 1800000).toISOString()),
    ];
    const oldEvents = [
      makeEvent(1, 'play', '2023-01-01T22:00:00Z'),
      makeEvent(1, 'stop', '2023-01-01T22:30:00Z'),
    ];
    const recentScore = scoreContent(content, recentEvents, []);
    const oldScore = scoreContent(content, oldEvents, []);
    expect(recentScore).toBeGreaterThan(oldScore);
  });

  it('getTopContent returns sorted results', () => {
    const c1 = makeContent(1, 3600);
    const c2 = makeContent(2, 3600);
    const now = new Date().toISOString();
    const later = new Date(Date.now() + 1800000).toISOString();
    const events = [
      makeEvent(1, 'play', now),
      makeEvent(1, 'stop', later),
      makeEvent(2, 'play', now),
      makeEvent(2, 'complete', later),
    ];
    const sessions = [makeSession(1, 2), makeSession(2, 5)];
    const ranked = rankContent([c1, c2], events, sessions, 10);
    expect(ranked.length).toBe(2);
    expect(ranked[0].score).toBeGreaterThanOrEqual(ranked[1].score);
  });
});
