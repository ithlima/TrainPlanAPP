import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';

export const DATABASE_NAME = 'acadmarjor.db';

/**
 * PRAGMAs obrigatórios para Android e iOS nativo (inclui `WAL` para durabilidade e concorrência).
 */
export const REQUIRED_SQLITE_PRAGMAS = [
  'PRAGMA journal_mode = WAL;',
  'PRAGMA synchronous = NORMAL;',
  'PRAGMA foreign_keys = ON;',
  'PRAGMA busy_timeout = 5000;',
  'PRAGMA temp_store = MEMORY;',
] as const;

/**
 * PRAGMAs obrigatórios para Web/PWA (`wa-sqlite.wasm` sobre `AccessHandlePoolVFS`/OPFS).
 * Omite `WAL` por restrição do VFS OPFS na Web, preservando integridade referencial.
 */
export const WEB_SQLITE_PRAGMAS = [
  'PRAGMA foreign_keys = ON;',
  'PRAGMA busy_timeout = 5000;',
  'PRAGMA temp_store = MEMORY;',
] as const;

export function getRequiredSqlitePragmas(platform: string = Platform.OS): readonly string[] {
  return platform === 'web' ? WEB_SQLITE_PRAGMAS : REQUIRED_SQLITE_PRAGMAS;
}

export function verifySqliteDriverAvailable(): boolean {
  return typeof SQLite.openDatabaseAsync === 'function';
}
