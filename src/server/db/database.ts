import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

export function createDatabase(filename = process.env['SQLITE_DATABASE_PATH'] ?? 'data/elearning.db') {
  if (filename === ':memory:') {
    const database = new Database(filename);
    database.pragma('foreign_keys = ON');
    return database;
  }
  const path = resolve(filename);
  mkdirSync(dirname(path), { recursive: true });
  const database = new Database(path);
  database.pragma('foreign_keys = ON');
  return database;
}
