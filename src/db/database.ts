import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';
import { drizzle, type ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import * as schema from './schema';

const INIT_SQL = `
PRAGMA journal_mode=WAL;
PRAGMA foreign_keys=ON;

CREATE TABLE IF NOT EXISTS languages (
  code TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  direction TEXT NOT NULL DEFAULT 'ltr'
);

CREATE TABLE IF NOT EXISTS translations (
  id TEXT PRIMARY KEY NOT NULL,
  language_code TEXT NOT NULL,
  identifier TEXT NOT NULL,
  title TEXT NOT NULL,
  version TEXT,
  license TEXT,
  source TEXT NOT NULL,
  manifest_raw TEXT,
  manifest_type TEXT,
  subtitle TEXT,
  book_content_revision INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS books (
  id TEXT PRIMARY KEY NOT NULL,
  translation_id TEXT NOT NULL,
  book_code TEXT NOT NULL,
  title TEXT,
  usfm_raw TEXT NOT NULL,
  processed_json TEXT,
  UNIQUE(translation_id, book_code),
  FOREIGN KEY (translation_id) REFERENCES translations(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS import_records (
  id TEXT PRIMARY KEY NOT NULL,
  filename TEXT,
  size_bytes INTEGER,
  status TEXT NOT NULL,
  error_message TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_translations_lang ON translations(language_code);
CREATE INDEX IF NOT EXISTS idx_books_translation ON books(translation_id);
`;

/** Existing installs before book_content_revision: add column (ignored if present). */
function migrateBookContentRevisionColumn(db: SQLiteDatabase) {
  try {
    db.execSync('ALTER TABLE translations ADD COLUMN book_content_revision INTEGER NOT NULL DEFAULT 0');
  } catch {
    // duplicate column name — already migrated
  }
}

let sqliteSingleton: SQLiteDatabase | null = null;
let drizzleSingleton: ExpoSQLiteDatabase<typeof schema> | null = null;

export function getRawDb(): SQLiteDatabase {
  if (!sqliteSingleton) {
    sqliteSingleton = openDatabaseSync('scripture-reader.db');
    sqliteSingleton.execSync(INIT_SQL);
    migrateBookContentRevisionColumn(sqliteSingleton);
  }
  return sqliteSingleton;
}

export function getDb(): ExpoSQLiteDatabase<typeof schema> {
  if (!drizzleSingleton) {
    drizzleSingleton = drizzle(getRawDb(), { schema });
  }
  return drizzleSingleton;
}

export function resetDbSingletonsForTests() {
  sqliteSingleton = null;
  drizzleSingleton = null;
}
