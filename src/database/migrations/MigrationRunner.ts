import { createAppError } from '@/domain';
import { nowIsoTimestamp, sha256Hex } from '@/utils';

import type { AppliedMigration, Clock, MigrationDefinition, SqlDatabaseDriver } from '../types';

import { DATABASE_MIGRATIONS } from './index';

const ENSURE_SCHEMA_MIGRATIONS_SQL = `
CREATE TABLE IF NOT EXISTS schema_migrations (
  version           INTEGER PRIMARY KEY CHECK (version >= 1),
  name              TEXT    NOT NULL UNIQUE,
  checksum_sha256   TEXT    NOT NULL,
  applied_at        TEXT    NOT NULL,
  execution_time_ms INTEGER NOT NULL CHECK (execution_time_ms >= 0)
);
`;

interface SchemaMigrationRow {
  readonly version: number;
  readonly name: string;
  readonly checksum_sha256: string;
  readonly applied_at: string;
  readonly execution_time_ms: number;
}

export interface MigrationRunResult {
  readonly applied: readonly AppliedMigration[];
  readonly schemaVersion: number;
}

function validateCatalog(migrations: readonly MigrationDefinition[]): void {
  let previousVersion = 0;
  for (const migration of migrations) {
    if (!Number.isInteger(migration.version) || migration.version < 1) {
      throw createAppError('ERR-INT-001', `Versão de migração inválida: ${migration.version}`);
    }
    if (migration.version <= previousVersion) {
      throw createAppError(
        'ERR-INT-001',
        `Catálogo de migrações fora de ordem crescente na versão ${migration.version}`,
      );
    }
    previousVersion = migration.version;
  }
}

/**
 * Executa migrações versionadas pendentes de forma atômica (`BEGIN IMMEDIATE`),
 * validando checksums SHA-256 de migrações já aplicadas e `PRAGMA foreign_key_check`.
 */
export async function runMigrations(
  driver: SqlDatabaseDriver,
  migrations: readonly MigrationDefinition[] = DATABASE_MIGRATIONS,
  clock: Clock = nowIsoTimestamp,
): Promise<MigrationRunResult> {
  validateCatalog(migrations);
  await driver.exec(ENSURE_SCHEMA_MIGRATIONS_SQL);

  const appliedRows = await driver.getAll<SchemaMigrationRow>(
    'SELECT version, name, checksum_sha256, applied_at, execution_time_ms FROM schema_migrations ORDER BY version ASC;',
  );

  const catalogByVersion = new Map<number, MigrationDefinition>();
  for (const definition of migrations) {
    catalogByVersion.set(definition.version, definition);
  }

  let maxAppliedVersion = 0;
  for (const row of appliedRows) {
    const definition = catalogByVersion.get(row.version);
    if (!definition) {
      throw createAppError('ERR-INT-MIGRATION-UNKNOWN', `versão ${row.version} (${row.name})`);
    }
    const expectedChecksum = sha256Hex(definition.sql);
    if (row.checksum_sha256 !== expectedChecksum) {
      throw createAppError('ERR-INT-MIGRATION-CHECKSUM', `migração ${row.version} (${row.name})`);
    }
    if (row.version > maxAppliedVersion) {
      maxAppliedVersion = row.version;
    }
  }

  const pending = migrations.filter((definition) => definition.version > maxAppliedVersion);
  const applied: AppliedMigration[] = [];

  for (const migration of pending) {
    const checksum = sha256Hex(migration.sql);
    const executionTimeMs = await driver.withImmediateTransaction(async (tx) => {
      const startedAtMs = Date.now();
      await tx.exec(migration.sql);

      const fkViolations = await tx.getAll<Record<string, unknown>>('PRAGMA foreign_key_check;');
      if (fkViolations.length > 0) {
        throw createAppError(
          'ERR-INT-FK-CHECK',
          `${fkViolations.length} violação(ões) na migração ${migration.version}`,
        );
      }

      const elapsed = Math.max(0, Date.now() - startedAtMs);
      await tx.run(
        `INSERT INTO schema_migrations (version, name, checksum_sha256, applied_at, execution_time_ms)
         VALUES (?, ?, ?, ?, ?);`,
        [migration.version, migration.name, checksum, clock(), elapsed],
      );
      await tx.exec(`PRAGMA user_version = ${migration.version};`);
      return elapsed;
    });

    applied.push({
      version: migration.version,
      name: migration.name,
      checksumSha256: checksum,
      executionTimeMs,
    });
    maxAppliedVersion = migration.version;
  }

  return { applied, schemaVersion: maxAppliedVersion };
}
