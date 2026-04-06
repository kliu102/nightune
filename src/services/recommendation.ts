import type { PlaybackEventRow, ContentRow, SleepSessionRow } from '../db/queries';

export interface ScoredContent {
  content: ContentRow;
  score: number;
  completionRate: number;
  recency: number;
  avgRating: number;
}

export function scoreContent(
  content: ContentRow,
  events: PlaybackEventRow[],
  sessions: SleepSessionRow[],
): number {
  const contentEvents = events.filter((e) => e.content_id === content.id);
  if (contentEvents.length === 0) return 0;

  const completionRate = calculateCompletionRate(content, contentEvents);
  const recency = calculateRecency(contentEvents);
  const avgRating = calculateAvgRating(content.id, sessions);

  return completionRate * recency * avgRating;
}

function calculateCompletionRate(
  content: ContentRow,
  events: PlaybackEventRow[],
): number {
  if (!content.duration_seconds || content.duration_seconds === 0) return 0.5;

  let totalPlayTime = 0;
  let lastPlayPosition = 0;
  let lastPlayTimestamp = 0;

  for (const event of events) {
    const eventTime = new Date(event.timestamp).getTime();
    if (event.event_type === 'play') {
      lastPlayPosition = event.position_seconds ?? 0;
      lastPlayTimestamp = eventTime;
    } else if (
      event.event_type === 'pause' ||
      event.event_type === 'stop' ||
      event.event_type === 'complete'
    ) {
      if (lastPlayTimestamp > 0) {
        const elapsed = (eventTime - lastPlayTimestamp) / 1000;
        totalPlayTime += Math.min(elapsed, content.duration_seconds);
        lastPlayTimestamp = 0;
      }
    }
  }

  // If last event was play (still playing or app killed), estimate
  if (lastPlayTimestamp > 0) {
    const elapsed = (Date.now() - lastPlayTimestamp) / 1000;
    totalPlayTime += Math.min(elapsed, content.duration_seconds);
  }

  return Math.min(totalPlayTime / content.duration_seconds, 1);
}

function calculateRecency(events: PlaybackEventRow[]): number {
  if (events.length === 0) return 0;
  const lastEvent = events[events.length - 1];
  const daysSince =
    (Date.now() - new Date(lastEvent.timestamp).getTime()) / (1000 * 60 * 60 * 24);
  return 1 / (daysSince + 1);
}

function calculateAvgRating(
  contentId: number,
  sessions: SleepSessionRow[],
): number {
  const relevant = sessions.filter(
    (s) => s.last_content_id === contentId && s.rating != null,
  );
  if (relevant.length === 0) return 3; // Default rating
  const sum = relevant.reduce((acc, s) => acc + (s.rating ?? 0), 0);
  return sum / relevant.length;
}

export function rankContent(
  allContent: ContentRow[],
  events: PlaybackEventRow[],
  sessions: SleepSessionRow[],
  limit: number = 20,
): ScoredContent[] {
  const scored = allContent.map((content) => {
    const contentEvents = events.filter((e) => e.content_id === content.id);
    const s = scoreContent(content, events, sessions);
    return {
      content,
      score: s,
      completionRate: calculateCompletionRate(content, contentEvents),
      recency: calculateRecency(contentEvents),
      avgRating: calculateAvgRating(content.id, sessions),
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

export function buildTonightsMix(
  allContent: ContentRow[],
  events: PlaybackEventRow[],
  sessions: SleepSessionRow[],
  size: number = 10,
): ContentRow[] {
  const ranked = rankContent(allContent, events, sessions, size * 2);

  if (ranked.length === 0) return allContent.slice(0, size);

  // Mix top scored with some randomness
  const result: ContentRow[] = [];
  const pool = [...ranked];

  while (result.length < size && pool.length > 0) {
    // Weighted random: higher score = higher chance
    const totalScore = pool.reduce((acc, s) => acc + s.score + 0.1, 0);
    let r = Math.random() * totalScore;
    let idx = 0;
    for (let i = 0; i < pool.length; i++) {
      r -= pool[i].score + 0.1;
      if (r <= 0) {
        idx = i;
        break;
      }
    }
    result.push(pool[idx].content);
    pool.splice(idx, 1);
  }

  return result;
}
