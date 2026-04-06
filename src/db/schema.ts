import type { SQLiteDatabase } from 'expo-sqlite';

export const CATEGORIES = [
  'rain',
  'ocean',
  'forest',
  'white_noise',
  'audiobooks',
] as const;

export type Category = (typeof CATEGORIES)[number];

export async function initializeDatabase(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS sources (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      api_base_url TEXT
    );

    CREATE TABLE IF NOT EXISTS content (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_id INTEGER NOT NULL,
      external_id TEXT NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      duration_seconds INTEGER,
      preview_url TEXT,
      metadata TEXT,
      added_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (source_id) REFERENCES sources(id),
      UNIQUE(source_id, external_id)
    );

    CREATE TABLE IF NOT EXISTS playback_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      content_id INTEGER NOT NULL,
      event_type TEXT NOT NULL,
      position_seconds REAL,
      timestamp TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (content_id) REFERENCES content(id)
    );

    CREATE TABLE IF NOT EXISTS sleep_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      sleep_onset_time TEXT,
      last_content_id INTEGER,
      rating INTEGER,
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (last_content_id) REFERENCES content(id)
    );

    CREATE TABLE IF NOT EXISTS ratings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      content_id INTEGER NOT NULL,
      thumbs_up INTEGER NOT NULL DEFAULT 0,
      rated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (content_id) REFERENCES content(id)
    );

    INSERT OR IGNORE INTO sources (name, api_base_url) VALUES ('freesound', 'https://freesound.org/apiv2');
    INSERT OR IGNORE INTO sources (name, api_base_url) VALUES ('librivox', 'https://librivox.org/api/feed');
    INSERT OR IGNORE INTO sources (name, api_base_url) VALUES ('procedural', NULL);

    CREATE TABLE IF NOT EXISTS bookmarks (
      content_id INTEGER PRIMARY KEY,
      position_seconds REAL NOT NULL DEFAULT 0,
      duration_seconds REAL,
      completed INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (content_id) REFERENCES content(id)
    );

    CREATE TABLE IF NOT EXISTS play_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      source_url TEXT,
      played_at TEXT DEFAULT (datetime('now'))
    );
  `);
}
