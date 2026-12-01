// One SQLite file (Node's built-in driver). Every row that belongs to a person carries user_id and is
// deleted with the account.
import { DatabaseSync } from "node:sqlite";

export function openDb(file) {
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, pw TEXT NOT NULL, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
    -- workouts no longer come into Range: drop the old SugarWOD tables and the logins stored in them
    DROP TABLE IF EXISTS workouts;
    DROP TABLE IF EXISTS connections;
    DROP TABLE IF EXISTS push_subs;
    CREATE TABLE IF NOT EXISTS app_state (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, data TEXT NOT NULL, updated INTEGER NOT NULL);
  `);
  return db;
}
