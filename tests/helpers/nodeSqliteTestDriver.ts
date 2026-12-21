import { DatabaseSync } from 'node:sqlite';
import type { NodeSqliteParam } from 'node:sqlite';

import { AsyncMutex, initializeDatabase } from '@/database';
import type {
  Clock,
  InitializedDatabase,
  MigrationDefinition,
  SqlBindValue,
  SqlDatabaseDriver,
  SqlExecutor,
  SqlRunResult,
} from '@/database';
import type { UnitOfWork } from '@/domain';
import { createSqliteUnitOfWork } from '@/repositories';

export interface NodeSqliteDriverOptions {
  /** Hook opcional para simular falhas determinísticas (ex.: disco cheio, crash mid-tx). */
  readonly beforeRun?: (sql: string, params: readonly SqlBindValue[]) => void;
  readonly beforeExec?: (sql: string) => void;
}

export interface NodeSqliteTestDriver extends SqlDatabaseDriver {
  readonly rawDatabase: DatabaseSync;
}

function normalizeParams(params: readonly SqlBindValue[]): NodeSqliteParam[] {
  return params.map((value) => (value === undefined ? null : value));
}

function cloneRow<TRow>(row: Record<string, unknown>): TRow {
  // node:sqlite retorna objetos com protótipo null; clonamos para espelhar expo-sqlite.
  return { ...row } as TRow;
}

export function createNodeSqliteTestDriver(
  location = ':memory:',
  options: NodeSqliteDriverOptions = {},
): NodeSqliteTestDriver {
  const database = new DatabaseSync(location);
  const mutex = new AsyncMutex();

  const rawExecutor: SqlExecutor = {
    async exec(sql: string): Promise<void> {
      options.beforeExec?.(sql);
      database.exec(sql);
    },
    async run(sql: string, params: readonly SqlBindValue[] = []): Promise<SqlRunResult> {
      options.beforeRun?.(sql, params);
      const statement = database.prepare(sql);
      const result = statement.run(...normalizeParams(params));
      return {
        changes: Number(result.changes),
        lastInsertRowId: Number(result.lastInsertRowid),
      };
    },
    async getFirst<TRow>(sql: string, params: readonly SqlBindValue[] = []): Promise<TRow | null> {
      const statement = database.prepare(sql);
      const row = statement.get(...normalizeParams(params));
      return row === undefined ? null : cloneRow<TRow>(row);
    },
    async getAll<TRow>(sql: string, params: readonly SqlBindValue[] = []): Promise<TRow[]> {
      const statement = database.prepare(sql);
      const rows = statement.all(...normalizeParams(params));
      return rows.map((row) => cloneRow<TRow>(row));
    },
  };

  return {
    rawDatabase: database,
    exec: (sql) => mutex.runExclusive(() => rawExecutor.exec(sql)),
    run: (sql, params) => mutex.runExclusive(() => rawExecutor.run(sql, params)),
    getFirst: <TRow>(sql: string, params?: readonly SqlBindValue[]) =>
      mutex.runExclusive(() => rawExecutor.getFirst<TRow>(sql, params)),
    getAll: <TRow>(sql: string, params?: readonly SqlBindValue[]) =>
      mutex.runExclusive(() => rawExecutor.getAll<TRow>(sql, params)),
    withImmediateTransaction: <T>(work: (tx: SqlExecutor) => Promise<T>) =>
      mutex.runExclusive(async () => {
        database.exec('BEGIN IMMEDIATE;');
        try {
          const result = await work(rawExecutor);
          database.exec('COMMIT;');
          return result;
        } catch (error) {
          try {
            database.exec('ROLLBACK;');
          } catch {
            // SQLite pode já ter revertido a transação.
          }
          throw error;
        }
      }),
    close: () =>
      mutex.runExclusive(async () => {
        database.close();
      }),
  };
}

export interface TestDatabaseContext {
  readonly driver: NodeSqliteTestDriver;
  readonly initialized: InitializedDatabase;
  readonly unitOfWork: UnitOfWork;
  close(): Promise<void>;
}

export async function createTestDatabaseContext(options?: {
  location?: string;
  driverOptions?: NodeSqliteDriverOptions;
  migrations?: readonly MigrationDefinition[];
  clock?: Clock;
}): Promise<TestDatabaseContext> {
  const driver = createNodeSqliteTestDriver(
    options?.location ?? ':memory:',
    options?.driverOptions,
  );
  const initialized = await initializeDatabase({
    driver,
    migrations: options?.migrations,
    clock: options?.clock,
  });
  const unitOfWork = createSqliteUnitOfWork(initialized.transactionManager, options?.clock);

  return {
    driver,
    initialized,
    unitOfWork,
    close: () => driver.close(),
  };
}

/** Relógio determinístico incremental para testes de cronologia e auditoria. */
export function createSequentialClock(startIso = '2026-12-20T10:00:00.000Z'): () => string {
  let currentMs = Date.parse(startIso);
  return () => {
    const value = new Date(currentMs).toISOString();
    currentMs += 1000;
    return value;
  };
}
