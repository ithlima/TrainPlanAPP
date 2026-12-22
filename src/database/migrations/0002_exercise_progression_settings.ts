import type { MigrationDefinition } from '../types';

/**
 * Migração 0002 — Configurações individuais de progressão por exercício (MOD-08).
 * IMUTÁVEL após aplicação: protegida por checksum SHA-256 em `schema_migrations`.
 */
export const MIGRATION_0002_EXERCISE_PROGRESSION_SETTINGS: MigrationDefinition = {
  version: 2,
  name: '0002_exercise_progression_settings',
  sql: `
CREATE TABLE IF NOT EXISTS exercise_progression_settings (
  exercise_id TEXT PRIMARY KEY REFERENCES exercises(id) ON DELETE RESTRICT,
  target_reps_min INTEGER NOT NULL DEFAULT 8 CHECK (target_reps_min BETWEEN 1 AND 999),
  target_reps_max INTEGER NOT NULL DEFAULT 12 CHECK (target_reps_max BETWEEN target_reps_min AND 999),
  weight_increment REAL NOT NULL DEFAULT 2.5 CHECK (weight_increment > 0 AND weight_increment <= 100),
  load_unit TEXT NOT NULL DEFAULT 'kg' CHECK (load_unit IN ('kg', 'lb')),
  dismissed_suggestion_signature TEXT NULL,
  dismissed_at TEXT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`,
};
