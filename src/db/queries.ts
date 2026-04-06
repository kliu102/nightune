import type { SQLiteDatabase } from 'expo-sqlite';
import type { Category } from './schema';

export interface ContentRow {
  id: number;
  source_id: number;
  external_id: string;
  title: string;
  category: Category;
  duration_seconds: number | null;
  preview_url: string | null;
  metadata: string | null;
  added_at: string;
  bundledAsset?: any; // Runtime-only: populated from starter pack
}

export interface PlaybackEventRow {
  id: number;
  content_id: number;
  event_type: 'play' | 'pause' | 'stop' | 'skip' | 'complete';
  position_seconds: number | null;
  timestamp: string;
}

export interface SleepSessionRow {
  id: number;
  date: string;
  sleep_onset_time: string | null;
  last_content_id: number | null;
  rating: number | null;
  notes: string | null;
  created_at: string;
}

export async function getSourceId(
  db: SQLiteDatabase,
  name: string,
): Promise<number> {
  const row = await db.getFirstAsync<{ id: number }>(
    'SELECT id FROM sources WHERE name = ?',
    name,
  );
  if (!row) throw new Error(`Source "${name}" not found`);
  return row.id;
}

export async function insertContent(
  db: SQLiteDatabase,
  sourceId: number,
  externalId: string,
  title: string,
  category: Category,
  durationSeconds: number | null,
  previewUrl: string | null,
  metadata?: Record<string, unknown>,
): Promise<number> {
  const result = await db.runAsync(
    `INSERT OR IGNORE INTO content (source_id, external_id, title, category, duration_seconds, preview_url, metadata)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    sourceId,
    externalId,
    title,
    category,
    durationSeconds,
    previewUrl,
    metadata ? JSON.stringify(metadata) : null,
  );
  if (result.changes === 0) {
    const existing = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM content WHERE source_id = ? AND external_id = ?',
      sourceId,
      externalId,
    );
    return existing!.id;
  }
  return result.lastInsertRowId;
}

export async function insertPlaybackEvent(
  db: SQLiteDatabase,
  contentId: number,
  eventType: PlaybackEventRow['event_type'],
  positionSeconds?: number,
): Promise<void> {
  await db.runAsync(
    'INSERT INTO playback_events (content_id, event_type, position_seconds) VALUES (?, ?, ?)',
    contentId,
    eventType,
    positionSeconds ?? null,
  );
}

export async function insertSleepSession(
  db: SQLiteDatabase,
  date: string,
  sleepOnsetTime: string | null,
  lastContentId: number | null,
  rating: number | null,
): Promise<number> {
  const result = await db.runAsync(
    'INSERT INTO sleep_sessions (date, sleep_onset_time, last_content_id, rating) VALUES (?, ?, ?, ?)',
    date,
    sleepOnsetTime,
    lastContentId,
    rating,
  );
  return result.lastInsertRowId;
}

export async function updateSleepSessionRating(
  db: SQLiteDatabase,
  sessionId: number,
  rating: number,
): Promise<void> {
  await db.runAsync(
    'UPDATE sleep_sessions SET rating = ? WHERE id = ?',
    rating,
    sessionId,
  );
}

export async function insertRating(
  db: SQLiteDatabase,
  contentId: number,
  thumbsUp: number,
): Promise<void> {
  await db.runAsync(
    'INSERT INTO ratings (content_id, thumbs_up) VALUES (?, ?)',
    contentId,
    thumbsUp,
  );
}

export async function getContentByCategory(
  db: SQLiteDatabase,
  category: Category,
): Promise<ContentRow[]> {
  return db.getAllAsync<ContentRow>(
    'SELECT * FROM content WHERE category = ? ORDER BY id ASC',
    category,
  );
}

export async function getAllContent(
  db: SQLiteDatabase,
): Promise<ContentRow[]> {
  return db.getAllAsync<ContentRow>(
    'SELECT * FROM content ORDER BY category, id ASC',
  );
}

export async function getPlaybackEventsSince(
  db: SQLiteDatabase,
  since: string,
): Promise<PlaybackEventRow[]> {
  return db.getAllAsync<PlaybackEventRow>(
    'SELECT * FROM playback_events WHERE timestamp >= ? ORDER BY timestamp ASC',
    since,
  );
}

export async function getAllPlaybackEvents(
  db: SQLiteDatabase,
): Promise<PlaybackEventRow[]> {
  return db.getAllAsync<PlaybackEventRow>(
    "SELECT * FROM playback_events WHERE timestamp >= datetime('now', '-30 days') ORDER BY timestamp ASC",
  );
}

export async function getLatestSleepSession(
  db: SQLiteDatabase,
): Promise<SleepSessionRow | null> {
  return db.getFirstAsync<SleepSessionRow>(
    'SELECT * FROM sleep_sessions ORDER BY created_at DESC LIMIT 1',
  );
}

export async function getSleepSessions(
  db: SQLiteDatabase,
  limit: number = 30,
): Promise<SleepSessionRow[]> {
  return db.getAllAsync<SleepSessionRow>(
    'SELECT * FROM sleep_sessions ORDER BY date DESC LIMIT ?',
    limit,
  );
}

export async function getContentById(
  db: SQLiteDatabase,
  id: number,
): Promise<ContentRow | null> {
  return db.getFirstAsync<ContentRow>(
    'SELECT * FROM content WHERE id = ?',
    id,
  );
}

export interface PlayHistoryRow {
  title: string;
  category: string;
  source_url: string | null;
  last_played: string;
  play_count: number;
}

export async function insertPlayHistory(
  db: SQLiteDatabase,
  title: string,
  category: string,
  sourceUrl: string | null,
): Promise<void> {
  await db.runAsync(
    'INSERT INTO play_history (title, category, source_url) VALUES (?, ?, ?)',
    title,
    category,
    sourceUrl,
  );
}

export async function getPlayHistory(
  db: SQLiteDatabase,
  limit: number = 50,
): Promise<PlayHistoryRow[]> {
  return db.getAllAsync<PlayHistoryRow>(
    `SELECT
       title,
       category,
       source_url,
       MAX(played_at) as last_played,
       COUNT(*) as play_count
     FROM play_history
     GROUP BY title
     ORDER BY last_played DESC
     LIMIT ?`,
    limit,
  );
}

// Bookmarks

export interface BookmarkRow {
  content_id: number;
  position_seconds: number;
  duration_seconds: number | null;
  completed: number;
  updated_at: string;
}

export async function saveBookmark(
  db: SQLiteDatabase,
  contentId: number,
  positionSeconds: number,
  durationSeconds?: number,
): Promise<void> {
  const completed = durationSeconds && positionSeconds >= durationSeconds * 0.95 ? 1 : 0;
  await db.runAsync(
    `INSERT INTO bookmarks (content_id, position_seconds, duration_seconds, completed, updated_at)
     VALUES (?, ?, ?, ?, datetime('now'))
     ON CONFLICT(content_id) DO UPDATE SET
       position_seconds = excluded.position_seconds,
       duration_seconds = excluded.duration_seconds,
       completed = CASE WHEN excluded.completed = 1 THEN 1 ELSE bookmarks.completed END,
       updated_at = datetime('now')`,
    contentId,
    positionSeconds,
    durationSeconds ?? null,
    completed,
  );
}

export async function getBookmark(
  db: SQLiteDatabase,
  contentId: number,
): Promise<BookmarkRow | null> {
  return db.getFirstAsync<BookmarkRow>(
    'SELECT * FROM bookmarks WHERE content_id = ?',
    contentId,
  );
}

export async function getBookmarksForIds(
  db: SQLiteDatabase,
  contentIds: number[],
): Promise<BookmarkRow[]> {
  if (contentIds.length === 0) return [];
  const placeholders = contentIds.map(() => '?').join(',');
  return db.getAllAsync<BookmarkRow>(
    `SELECT * FROM bookmarks WHERE content_id IN (${placeholders})`,
    ...contentIds,
  );
}

export async function getRecentBookmarks(
  db: SQLiteDatabase,
  limit: number = 10,
): Promise<(BookmarkRow & { title: string; category: string; metadata: string | null })[]> {
  return db.getAllAsync(
    `SELECT b.*, c.title, c.category, c.metadata
     FROM bookmarks b
     JOIN content c ON c.id = b.content_id
     WHERE b.completed = 0 AND b.position_seconds > 0
     ORDER BY b.updated_at DESC
     LIMIT ?`,
    limit,
  );
}
