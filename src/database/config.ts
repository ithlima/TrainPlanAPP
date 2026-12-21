import * as SQLite from 'expo-sqlite';

export const DATABASE_NAME = 'acadmarjor.db';

export const REQUIRED_SQLITE_PRAGMAS = [
  'PRAGMA journal_mode = WAL;',
  'PRAGMA synchronous = NORMAL;',
  'PRAGMA foreign_keys = ON;',
  'PRAGMA busy_timeout = 5000;',
  'PRAGMA temp_store = MEMORY;',
] as const;

export function verifySqliteDriverAvailable(): boolean {
  return typeof SQLite.openDatabaseAsync === 'function';
}
