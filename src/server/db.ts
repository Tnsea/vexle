import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";

const DEFAULT_DATABASE_PATH = join(process.cwd(), ".data", "vexle.sqlite");

declare global {
  var vexleDatabase: Database.Database | undefined;
  var vexleDatabasePath: string | undefined;
}

function migrate(database: Database.Database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS anonymous_sessions (
      id TEXT PRIMARY KEY,
      created_at INTEGER NOT NULL,
      last_seen_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL REFERENCES anonymous_sessions(id) ON DELETE CASCADE,
      puzzle_id TEXT NOT NULL,
      date_key TEXT,
      mode TEXT NOT NULL CHECK (mode IN ('daily', 'practice')),
      flag_code TEXT NOT NULL,
      score INTEGER NOT NULL CHECK (score BETWEEN 0 AND 100),
      algorithm_version TEXT NOT NULL,
      drawing_png BLOB NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS results_daily_once
      ON results(session_id, date_key)
      WHERE mode = 'daily';

    CREATE INDEX IF NOT EXISTS results_session_created
      ON results(session_id, created_at DESC);
  `);
}

export function getDatabase() {
  const databasePath = process.env.VEXLE_DB_PATH || DEFAULT_DATABASE_PATH;
  if (globalThis.vexleDatabase && globalThis.vexleDatabasePath === databasePath) {
    return globalThis.vexleDatabase;
  }

  globalThis.vexleDatabase?.close();
  mkdirSync(dirname(databasePath), { recursive: true });
  const database = new Database(databasePath);
  database.pragma("journal_mode = WAL");
  database.pragma("foreign_keys = ON");
  database.pragma("busy_timeout = 5000");
  migrate(database);
  globalThis.vexleDatabase = database;
  globalThis.vexleDatabasePath = databasePath;
  return database;
}

export function ensureSession(sessionId: string) {
  const database = getDatabase();
  const now = Date.now();
  database.prepare(`
    INSERT INTO anonymous_sessions (id, created_at, last_seen_at)
    VALUES (?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET last_seen_at = excluded.last_seen_at
  `).run(sessionId, now, now);
}
