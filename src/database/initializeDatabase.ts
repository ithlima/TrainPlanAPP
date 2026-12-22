import { Platform } from 'react-native';

import { createAppError, isAppError } from '@/domain';
import { nowIsoTimestamp } from '@/utils';

import { DATABASE_NAME, getRequiredSqlitePragmas } from './config';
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
  readonly platform?: string;
}

export interface InitializedDatabase {
  readonly driver: SqlDatabaseDriver;
  readonly transactionManager: SqliteTransactionManager;
  readonly appliedMigrations: readonly AppliedMigration[];
  readonly schemaVersion: number;
}

function mapWebStorageError(error: unknown): unknown {
  if (isAppError(error)) {
    return error;
  }
  const message =
    typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message: unknown }).message)
      : String(error);

  if (/NoModificationAllowedError|AccessHandlePoolVFS|createSyncAccessHandle/i.test(message)) {
    return createAppError(
      'ERR-INT-001',
      'Feche outras abas abertas do AcadMarjor ou saia do modo de navegação privada para liberar o banco local (OPFS).',
      error,
    );
  }
  if (/SharedArrayBuffer|crossOriginIsolated|atomics/i.test(message)) {
    return createAppError(
      'ERR-INT-001',
      'Seu navegador não habilitou isolamento de origem (COOP/COEP) necessário para o banco SQLite local. Acesse via HTTPS ou atualize o navegador.',
      error,
    );
  }
  return error;
}

/**
 * Abre o banco SQLite local, aplica os PRAGMAs obrigatórios para a plataforma (`WAL` no nativo,
 * compatível com OPFS na Web), confirma `foreign_keys = 1`, executa migrações versionadas e
 * valida `PRAGMA foreign_key_check`.
 */
export async function initializeDatabase(
  options: InitializeDatabaseOptions = {},
): Promise<InitializedDatabase> {
  const platform = options.platform ?? Platform.OS;
  const ownsDriver = options.driver === undefined;
  let driver: SqlDatabaseDriver;

  try {
    driver = options.driver ?? (await openExpoSqliteDriver(options.databaseName ?? DATABASE_NAME));
  } catch (error) {
    throw platform === 'web' ? mapWebStorageError(error) : error;
  }

  try {
    const pragmas = getRequiredSqlitePragmas(platform);
    for (const pragma of pragmas) {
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
    throw platform === 'web' ? mapWebStorageError(error) : error;
  }
}
