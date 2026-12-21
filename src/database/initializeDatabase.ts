import { createAppError } from '@/domain';
import { nowIsoTimestamp } from '@/utils';

import { DATABASE_NAME, REQUIRED_SQLITE_PRAGMAS } from './config';
import { openExpoSqliteDriver } from './expoSqliteDriver';
import { DATABASE_MIGRATIONS } from './migrations';
import { runMigrations } from './migrations/MigrationRunner';
import { SqliteTransactionManager } from './transactions/SqliteTransactionManager';
import type { AppliedMigration, Clock, MigrationDefinition, SqlDatabaseDriver } from './types';

export interface InitializeDatabaseOptions {
  readonly driver?: SqlDatabaseDriver;
  readonly databaseName?: string;
  readonly migrations?: readonly MigrationDefinition[];
  readonly clock?: Clock;
}

export interface InitializedDatabase {
  readonly driver: SqlDatabaseDriver;
  readonly transactionManager: SqliteTransactionManager;
  readonly appliedMigrations: readonly AppliedMigration[];
  readonly schemaVersion: number;
}

/**
 * Abre o banco SQLite local, aplica os 5 PRAGMAs obrigatórios, confirma `foreign_keys = 1`,
 * executa migrações versionadas e valida `PRAGMA foreign_key_check`.
 */
export async function initializeDatabase(
  options: InitializeDatabaseOptions = {},
): Promise<InitializedDatabase> {
  const ownsDriver = options.driver === undefined;
  const driver =
    options.driver ?? (await openExpoSqliteDriver(options.databaseName ?? DATABASE_NAME));

  try {
    for (const pragma of REQUIRED_SQLITE_PRAGMAS) {
      await driver.exec(pragma);
    }

    const fkRow = await driver.getFirst<{ foreign_keys: number }>('PRAGMA foreign_keys;');
    if (fkRow?.foreign_keys !== 1) {
      throw createAppError('ERR-INT-PRAGMA-FK');
    }

    const migrationResult = await runMigrations(
      driver,
      options.migrations ?? DATABASE_MIGRATIONS,
      options.clock ?? nowIsoTimestamp,
    );

    const fkViolations = await driver.getAll<Record<string, unknown>>('PRAGMA foreign_key_check;');
    if (fkViolations.length > 0) {
      throw createAppError('ERR-INT-FK-CHECK', `${fkViolations.length} violação(ões) detectada(s)`);
    }

    const transactionManager = new SqliteTransactionManager(driver);

    return {
      driver,
      transactionManager,
      appliedMigrations: migrationResult.applied,
      schemaVersion: migrationResult.schemaVersion,
    };
  } catch (error) {
    if (ownsDriver) {
      try {
        await driver.close();
      } catch {
        // Preserva o erro original da inicialização.
      }
    }
    throw error;
  }
}
