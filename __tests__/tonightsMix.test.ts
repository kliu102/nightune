import { buildTonightsMix, rankContent, scoreContent } from '../src/services/recommendation';
import type { ContentRow, PlaybackEventRow, SleepSessionRow } from '../src/db/queries';

function makeContent(id: number, duration: number = 3600, category: string = 'rain'): ContentRow {
  return {
    id,
    source_id: 1,
    external_id: String(id),
    title: `Track ${id}`,
    category: category as any,
    duration_seconds: duration,
    preview_url: `https://example.com/${id}.mp3`,
    metadata: null,
    added_at: '2024-01-01T00:00:00Z',
  };
}

function makeEvent(contentId: number, eventType: string, timestamp: string): PlaybackEventRow {
  return {
    id: Math.random(),
    content_id: contentId,
    event_type: eventType as PlaybackEventRow['event_type'],
    position_seconds: 0,
    timestamp,
  };
}

function makeSession(contentId: number, rating: number | null): SleepSessionRow {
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

describe('buildTonightsMix', () => {
  it('returns content even with no events', () => {
    const content = [makeContent(1), makeContent(2), makeContent(3)];
    const mix = buildTonightsMix(content, [], [], 3);
    expect(mix).toHaveLength(3);
  });

  it('respects size limit', () => {
    const content = Array.from({ length: 20 }, (_, i) => makeContent(i + 1));
    const mix = buildTonightsMix(content, [], [], 5);
    expect(mix).toHaveLength(5);
  });

  it('returns empty array for empty content', () => {
    const mix = buildTonightsMix([], [], [], 10);
    expect(mix).toHaveLength(0);
  });

  it('prefers higher-scored content', () => {
    const c1 = makeContent(1);
    const c2 = makeContent(2);
    const now = new Date().toISOString();
    const later = new Date(Date.now() + 1800000).toISOString();
    // Only c2 has been played
    const events = [
      makeEvent(2, 'play', now),
      makeEvent(2, 'complete', later),
    ];
    const sessions = [makeSession(2, 5)];
    const ranked = rankContent([c1, c2], events, sessions, 10);
    expect(ranked[0].content.id).toBe(2);
    expect(ranked[0].score).toBeGreaterThan(0);
    expect(ranked[1].score).toBe(0); // c1 never played
  });
});

describe('rankContent', () => {
  it('sorts by score descending', () => {
    const c1 = makeContent(1);
    const c2 = makeContent(2);
    const c3 = makeContent(3);
    const now = new Date().toISOString();
    const later = new Date(Date.now() + 3600000).toISOString();
    const events = [
      makeEvent(1, 'play', now),
      makeEvent(1, 'stop', later),
      makeEvent(2, 'play', now),
      makeEvent(2, 'complete', later),
      makeEvent(3, 'play', now),
      makeEvent(3, 'stop', new Date(Date.now() + 600000).toISOString()),
    ];
    const sessions = [makeSession(1, 2), makeSession(2, 5), makeSession(3, 3)];
    const ranked = rankContent([c1, c2, c3], events, sessions, 10);
    for (let i = 0; i < ranked.length - 1; i++) {
      expect(ranked[i].score).toBeGreaterThanOrEqual(ranked[i + 1].score);
    }
  });

  it('limits results', () => {
    const content = Array.from({ length: 10 }, (_, i) => makeContent(i + 1));
    const ranked = rankContent(content, [], [], 3);
    expect(ranked).toHaveLength(3);
  });
});
