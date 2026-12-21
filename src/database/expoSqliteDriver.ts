/**
 * Driver de produção sobre `expo-sqlite` (único ponto, junto de config.ts, que importa o pacote).
 *
 * Decisão técnica: NÃO usamos `withExclusiveTransactionAsync`, pois na versão 58.0.x ele abre uma
 * conexão separada (sem `PRAGMA foreign_keys = ON`) e executa `BEGIN` diferido. Em vez disso,
 * executamos `BEGIN IMMEDIATE` na própria conexão configurada e serializamos os demais acessos
 * com um mutex até o `COMMIT`/`ROLLBACK`.
 */
import * as SQLite from 'expo-sqlite';

import { AsyncMutex } from './AsyncMutex';
import type { SqlBindValue, SqlDatabaseDriver, SqlExecutor, SqlRunResult } from './types';

function createRawExecutor(database: SQLite.SQLiteDatabase): SqlExecutor {
  return {
    async exec(sql: string): Promise<void> {
      await database.execAsync(sql);
    },
    async run(sql: string, params: readonly SqlBindValue[] = []): Promise<SqlRunResult> {
      const result = await database.runAsync(sql, [...params]);
      return { changes: result.changes, lastInsertRowId: result.lastInsertRowId };
    },
    async getFirst<TRow>(sql: string, params: readonly SqlBindValue[] = []): Promise<TRow | null> {
      return database.getFirstAsync<TRow>(sql, [...params]);
    },
    async getAll<TRow>(sql: string, params: readonly SqlBindValue[] = []): Promise<TRow[]> {
      return database.getAllAsync<TRow>(sql, [...params]);
    },
  };
}

export function createExpoSqliteDriver(database: SQLite.SQLiteDatabase): SqlDatabaseDriver {
  const raw = createRawExecutor(database);
  const mutex = new AsyncMutex();

  return {
    exec: (sql) => mutex.runExclusive(() => raw.exec(sql)),
    run: (sql, params) => mutex.runExclusive(() => raw.run(sql, params)),
    getFirst: <TRow>(sql: string, params?: readonly SqlBindValue[]) =>
      mutex.runExclusive(() => raw.getFirst<TRow>(sql, params)),
    getAll: <TRow>(sql: string, params?: readonly SqlBindValue[]) =>
      mutex.runExclusive(() => raw.getAll<TRow>(sql, params)),
    withImmediateTransaction: <T>(work: (tx: SqlExecutor) => Promise<T>) =>
      mutex.runExclusive(async () => {
        await raw.exec('BEGIN IMMEDIATE;');
        try {
          const result = await work(raw);
          await raw.exec('COMMIT;');
          return result;
        } catch (error) {
          try {
            await raw.exec('ROLLBACK;');
          } catch {
            // O SQLite pode já ter revertido a transação; preserva o erro original.
          }
          throw error;
        }
      }),
    close: () => mutex.runExclusive(() => database.closeAsync()),
  };
}

export async function openExpoSqliteDriver(databaseName: string): Promise<SqlDatabaseDriver> {
  const database = await SQLite.openDatabaseAsync(databaseName);
  return createExpoSqliteDriver(database);
}
