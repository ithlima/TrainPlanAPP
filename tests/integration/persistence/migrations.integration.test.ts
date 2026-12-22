import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  DATABASE_MIGRATIONS,
  MIGRATION_0001_INITIAL_SCHEMA,
  MIGRATION_0002_EXERCISE_PROGRESSION_SETTINGS,
  runMigrations,
} from '@/database';
import type { MigrationDefinition } from '@/database';
import { isAppError } from '@/domain';

import {
  createNodeSqliteTestDriver,
  createTestDatabaseContext,
} from '../../helpers/nodeSqliteTestDriver';

const EXPECTED_TABLES = [
  'backup_audit_logs',
  'calendar_day_overrides',
  'exercise_progression_settings',
  'exercises',
  'schema_migrations',
  'session_exercises',
  'session_sets',
  'template_set_latest_references',
  'weekly_schedules',
  'workout_sessions',
  'workout_template_exercises',
  'workout_template_sets',
  'workout_templates',
];

describe('Migrações versionadas e inicialização SQLite', () => {
  it('cria as 13 tabelas, os 17 índices, user_version=2 e é idempotente em reabertura', async () => {
    const context = await createTestDatabaseContext();
    try {
      expect(context.initialized.schemaVersion).toBe(2);
      expect(context.initialized.appliedMigrations).toHaveLength(2);

      const tables = await context.driver.getAll<{ name: string }>(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name ASC;",
      );
      expect(tables.map((row) => row.name)).toEqual(EXPECTED_TABLES);

      const indexes = await context.driver.getAll<{ name: string }>(
        "SELECT name FROM sqlite_master WHERE type = 'index' AND name NOT LIKE 'sqlite_%' ORDER BY name ASC;",
      );
      expect(indexes).toHaveLength(17);

      const userVersion = await context.driver.getFirst<{ user_version: number }>(
        'PRAGMA user_version;',
      );
      expect(userVersion?.user_version).toBe(2);

      const secondRun = await runMigrations(context.driver, DATABASE_MIGRATIONS);
      expect(secondRun.applied).toHaveLength(0);
      expect(secondRun.schemaVersion).toBe(2);
    } finally {
      await context.close();
    }
  });

  it('ativa WAL em arquivo físico temporário e preserva dados entre conexões', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'acadmarjor-db-'));
    const dbPath = join(tempDir, 'test.db');

    try {
      const ctx1 = await createTestDatabaseContext({ location: dbPath });
      try {
        const journal = await ctx1.driver.getFirst<{ journal_mode: string }>(
          'PRAGMA journal_mode;',
        );
        expect(journal?.journal_mode.toLowerCase()).toBe('wal');

        await ctx1.unitOfWork.repositories.exercises.create({
          name: 'Agachamento Livre',
          muscleGroup: 'Quadríceps',
          equipment: 'Barra',
          loadModality: 'EXTERNAL_TOTAL',
        });
      } finally {
        await ctx1.close();
      }

      const ctx2 = await createTestDatabaseContext({ location: dbPath });
      try {
        expect(ctx2.initialized.appliedMigrations).toHaveLength(0);
        const found =
          await ctx2.unitOfWork.repositories.exercises.findActiveByName('agachamento livre');
        expect(found?.name).toBe('Agachamento Livre');
      } finally {
        await ctx2.close();
      }
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('aplica migração 0003 simulada e detecta checksum adulterado', async () => {
    const driver = createNodeSqliteTestDriver(':memory:');
    try {
      await runMigrations(driver, [
        MIGRATION_0001_INITIAL_SCHEMA,
        MIGRATION_0002_EXERCISE_PROGRESSION_SETTINGS,
      ]);
      const migration0003: MigrationDefinition = {
        version: 3,
        name: '0003_add_meta_probe',
        sql: 'CREATE TABLE meta_probe (id TEXT PRIMARY KEY);',
      };
      const upgrade = await runMigrations(driver, [
        MIGRATION_0001_INITIAL_SCHEMA,
        MIGRATION_0002_EXERCISE_PROGRESSION_SETTINGS,
        migration0003,
      ]);
      expect(upgrade.applied).toHaveLength(1);
      expect(upgrade.schemaVersion).toBe(3);

      const tampered: MigrationDefinition = {
        ...MIGRATION_0001_INITIAL_SCHEMA,
        sql: `${MIGRATION_0001_INITIAL_SCHEMA.sql}\n-- alterado`,
      };
      try {
        await runMigrations(driver, [
          tampered,
          MIGRATION_0002_EXERCISE_PROGRESSION_SETTINGS,
          migration0003,
        ]);
        throw new Error('Deveria ter rejeitado checksum adulterado.');
      } catch (error) {
        expect(isAppError(error)).toBe(true);
        if (isAppError(error)) {
          expect(error.code).toBe('ERR-INT-MIGRATION-CHECKSUM');
        }
      }
    } finally {
      await driver.close();
    }
  });

  it('reverte integralmente uma migração que falha no meio', async () => {
    const driver = createNodeSqliteTestDriver(':memory:');
    try {
      await runMigrations(driver, [
        MIGRATION_0001_INITIAL_SCHEMA,
        MIGRATION_0002_EXERCISE_PROGRESSION_SETTINGS,
      ]);
      const brokenMigration: MigrationDefinition = {
        version: 3,
        name: '0003_broken',
        sql: 'CREATE TABLE should_rollback (id TEXT PRIMARY KEY); INVALID SQL STATEMENT;',
      };

      await expect(
        runMigrations(driver, [
          MIGRATION_0001_INITIAL_SCHEMA,
          MIGRATION_0002_EXERCISE_PROGRESSION_SETTINGS,
          brokenMigration,
        ]),
      ).rejects.toThrow();

      const table = await driver.getFirst<{ name: string }>(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'should_rollback';",
      );
      expect(table).toBeNull();
      const userVersion = await driver.getFirst<{ user_version: number }>('PRAGMA user_version;');
      expect(userVersion?.user_version).toBe(2);
    } finally {
      await driver.close();
    }
  });
});
