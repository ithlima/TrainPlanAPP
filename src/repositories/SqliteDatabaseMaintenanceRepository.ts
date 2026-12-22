import { createAppError } from '@/domain';
import type { DatabaseMaintenanceRepository } from '@/domain';

import type { RepositoryDeps } from './helpers';

/**
 * Ordem inversa de dependências (filhos → pais) para limpeza controlada no modo `REPLACE`.
 * Preserva `schema_migrations` e `backup_audit_logs`.
 */
const BUSINESS_TABLES_DELETE_ORDER = [
  'template_set_latest_references',
  'session_sets',
  'session_exercises',
  'workout_sessions',
  'calendar_day_overrides',
  'weekly_schedules',
  'workout_template_sets',
  'workout_template_exercises',
  'workout_templates',
  'exercise_progression_settings',
  'exercises',
] as const;

export class SqliteDatabaseMaintenanceRepository implements DatabaseMaintenanceRepository {
  constructor(private readonly deps: RepositoryDeps) {}

  async assertQuickCheck(): Promise<void> {
    const rows = await this.deps.executor.getAll<{ quick_check: string }>('PRAGMA quick_check;');
    if (rows.length !== 1 || rows[0]?.quick_check.toLowerCase() !== 'ok') {
      throw createAppError('ERR-INT-QUICK-CHECK');
    }
  }

  async assertForeignKeys(): Promise<void> {
    const violations = await this.deps.executor.getAll<Record<string, unknown>>(
      'PRAGMA foreign_key_check;',
    );
    if (violations.length > 0) {
      throw createAppError('ERR-INT-FK-CHECK', `${violations.length} violação(ões) detectada(s)`);
    }
  }

  async getSchemaVersion(): Promise<number> {
    const row = await this.deps.executor.getFirst<{ user_version: number }>('PRAGMA user_version;');
    return row?.user_version ?? 0;
  }

  async purgeBusinessDataForReplace(): Promise<void> {
    await this.deps.atomic(async (tx) => {
      for (const tableName of BUSINESS_TABLES_DELETE_ORDER) {
        await tx.run(`DELETE FROM ${tableName};`);
      }
    });
  }
}
