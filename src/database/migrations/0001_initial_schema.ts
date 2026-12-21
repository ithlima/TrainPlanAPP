import type { MigrationDefinition } from '../types';

/**
 * Migração 0001 — esquema inicial completo (docs/DATABASE_SCHEMA.md §2 e §3).
 * 12 tabelas, FKs `ON DELETE RESTRICT`, CHECKs e 17 índices (7 únicos parciais).
 * IMUTÁVEL após publicação: o checksum SHA-256 deste SQL é validado a cada abertura.
 */
const SQL = `
CREATE TABLE IF NOT EXISTS schema_migrations (
  version           INTEGER PRIMARY KEY CHECK (version >= 1),
  name              TEXT    NOT NULL UNIQUE,
  checksum_sha256   TEXT    NOT NULL,
  applied_at        TEXT    NOT NULL,
  execution_time_ms INTEGER NOT NULL CHECK (execution_time_ms >= 0)
);

CREATE TABLE IF NOT EXISTS exercises (
  id                TEXT PRIMARY KEY,
  name              TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 2 AND 80),
  normalized_name   TEXT NOT NULL CHECK (length(trim(normalized_name)) BETWEEN 2 AND 80),
  muscle_group      TEXT NOT NULL CHECK (length(trim(muscle_group)) BETWEEN 2 AND 50),
  equipment         TEXT NOT NULL CHECK (length(trim(equipment)) BETWEEN 2 AND 50),
  load_modality     TEXT NOT NULL CHECK (load_modality IN (
                      'EXTERNAL_TOTAL', 'EXTERNAL_UNILATERAL', 'BODYWEIGHT',
                      'BODYWEIGHT_PLUS_LOAD', 'ASSISTED'
                    )),
  default_load_unit TEXT NOT NULL DEFAULT 'kg' CHECK (default_load_unit IN ('kg', 'lb')),
  status            TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ARCHIVED')),
  notes             TEXT NULL CHECK (notes IS NULL OR length(notes) <= 500),
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  archived_at       TEXT NULL,
  deleted_at        TEXT NULL,
  CHECK (status != 'ARCHIVED' OR archived_at IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS workout_templates (
  id                      TEXT    PRIMARY KEY,
  title                   TEXT    NOT NULL CHECK (length(trim(title)) BETWEEN 0 AND 100),
  structural_version      INTEGER NOT NULL DEFAULT 1 CHECK (structural_version >= 1),
  status                  TEXT    NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'ACTIVE', 'ARCHIVED')),
  created_from_session_id TEXT    NULL,
  notes                   TEXT    NULL CHECK (notes IS NULL OR length(notes) <= 500),
  created_at              TEXT    NOT NULL,
  updated_at              TEXT    NOT NULL,
  archived_at             TEXT    NULL,
  deleted_at              TEXT    NULL,
  CHECK (status = 'DRAFT' OR length(trim(title)) >= 2),
  CHECK (status != 'ARCHIVED' OR archived_at IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS workout_template_exercises (
  id                       TEXT    PRIMARY KEY,
  template_id              TEXT    NOT NULL,
  exercise_id              TEXT    NOT NULL,
  exercise_name_snapshot   TEXT    NOT NULL CHECK (length(trim(exercise_name_snapshot)) BETWEEN 2 AND 80),
  muscle_group_snapshot    TEXT    NOT NULL,
  equipment_snapshot       TEXT    NOT NULL,
  load_modality_snapshot   TEXT    NOT NULL CHECK (load_modality_snapshot IN (
                             'EXTERNAL_TOTAL', 'EXTERNAL_UNILATERAL', 'BODYWEIGHT',
                             'BODYWEIGHT_PLUS_LOAD', 'ASSISTED'
                           )),
  default_unit_snapshot    TEXT    NOT NULL CHECK (default_unit_snapshot IN ('kg', 'lb')),
  display_order            INTEGER NOT NULL CHECK (display_order >= 1),
  notes                    TEXT    NULL CHECK (notes IS NULL OR length(notes) <= 500),
  created_at               TEXT    NOT NULL,
  updated_at               TEXT    NOT NULL,
  deleted_at               TEXT    NULL,
  FOREIGN KEY (template_id) REFERENCES workout_templates(id) ON DELETE RESTRICT,
  FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS workout_template_sets (
  id                   TEXT    PRIMARY KEY,
  template_exercise_id TEXT    NOT NULL,
  set_order            INTEGER NOT NULL CHECK (set_order >= 1),
  initial_load         REAL    NOT NULL CHECK (initial_load >= 0 AND initial_load <= 2000),
  initial_reps         INTEGER NOT NULL CHECK (initial_reps >= 1 AND initial_reps <= 999),
  load_unit            TEXT    NOT NULL CHECK (load_unit IN ('kg', 'lb')),
  created_at           TEXT    NOT NULL,
  updated_at           TEXT    NOT NULL,
  deleted_at           TEXT    NULL,
  FOREIGN KEY (template_exercise_id) REFERENCES workout_template_exercises(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS workout_sessions (
  id                      TEXT    PRIMARY KEY,
  session_date            TEXT    NOT NULL CHECK (session_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  started_at              TEXT    NOT NULL,
  local_start_time        TEXT    NOT NULL CHECK (local_start_time GLOB '[0-9][0-9]:[0-9][0-9]:[0-9][0-9]'),
  completed_at            TEXT    NULL,
  timezone_offset_minutes INTEGER NOT NULL,
  status                  TEXT    NOT NULL CHECK (status IN ('IN_PROGRESS', 'COMPLETED', 'INTERRUPTED')),
  creation_type           TEXT    NOT NULL CHECK (creation_type IN ('FREE', 'TEMPLATE_BASED')),
  source_template_id      TEXT    NULL,
  source_template_version INTEGER NULL CHECK (source_template_version IS NULL OR source_template_version >= 1),
  workout_title_snapshot  TEXT    NOT NULL CHECK (length(trim(workout_title_snapshot)) BETWEEN 1 AND 100),
  notes                   TEXT    NULL CHECK (notes IS NULL OR length(notes) <= 500),
  created_at              TEXT    NOT NULL,
  updated_at              TEXT    NOT NULL,
  deleted_at              TEXT    NULL,
  FOREIGN KEY (source_template_id) REFERENCES workout_templates(id) ON DELETE RESTRICT,
  CHECK (
    (creation_type = 'FREE' AND source_template_id IS NULL AND source_template_version IS NULL)
    OR
    (creation_type = 'TEMPLATE_BASED' AND source_template_id IS NOT NULL AND source_template_version IS NOT NULL)
  ),
  CHECK (status != 'COMPLETED' OR completed_at IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS session_exercises (
  id                           TEXT    PRIMARY KEY,
  session_id                   TEXT    NOT NULL,
  exercise_id                  TEXT    NOT NULL,
  source_template_exercise_id  TEXT    NULL,
  exercise_name_snapshot       TEXT    NOT NULL CHECK (length(trim(exercise_name_snapshot)) BETWEEN 2 AND 80),
  muscle_group_snapshot        TEXT    NOT NULL,
  equipment_snapshot           TEXT    NOT NULL,
  load_modality_snapshot       TEXT    NOT NULL CHECK (load_modality_snapshot IN (
                                 'EXTERNAL_TOTAL', 'EXTERNAL_UNILATERAL', 'BODYWEIGHT',
                                 'BODYWEIGHT_PLUS_LOAD', 'ASSISTED'
                               )),
  display_order                INTEGER NOT NULL CHECK (display_order >= 1),
  notes                        TEXT    NULL CHECK (notes IS NULL OR length(notes) <= 500),
  created_at                   TEXT    NOT NULL,
  updated_at                   TEXT    NOT NULL,
  deleted_at                   TEXT    NULL,
  FOREIGN KEY (session_id) REFERENCES workout_sessions(id) ON DELETE RESTRICT,
  FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE RESTRICT,
  FOREIGN KEY (source_template_exercise_id) REFERENCES workout_template_exercises(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS session_sets (
  id                      TEXT    PRIMARY KEY,
  session_exercise_id     TEXT    NOT NULL,
  set_number              INTEGER NOT NULL CHECK (set_number >= 1),
  planned_load            REAL    NULL CHECK (planned_load IS NULL OR (planned_load >= 0 AND planned_load <= 2000)),
  planned_reps            INTEGER NULL CHECK (planned_reps IS NULL OR (planned_reps >= 1 AND planned_reps <= 999)),
  planned_source          TEXT    NOT NULL DEFAULT 'NONE' CHECK (planned_source IN (
                            'INITIAL_PRESCRIPTION', 'LATEST_REFERENCE', 'NONE'
                          )),
  executed_load           REAL    NULL CHECK (executed_load IS NULL OR (executed_load >= 0 AND executed_load <= 2000)),
  executed_reps           INTEGER NULL CHECK (executed_reps IS NULL OR (executed_reps >= 1 AND executed_reps <= 999)),
  load_unit               TEXT    NOT NULL CHECK (load_unit IN ('kg', 'lb')),
  source_template_set_id  TEXT    NULL,
  completion_status       TEXT    NOT NULL DEFAULT 'PENDING' CHECK (completion_status IN ('PENDING', 'COMPLETED', 'SKIPPED')),
  completed_at            TEXT    NULL,
  notes                   TEXT    NULL CHECK (notes IS NULL OR length(notes) <= 250),
  created_at              TEXT    NOT NULL,
  updated_at              TEXT    NOT NULL,
  deleted_at              TEXT    NULL,
  FOREIGN KEY (session_exercise_id) REFERENCES session_exercises(id) ON DELETE RESTRICT,
  FOREIGN KEY (source_template_set_id) REFERENCES workout_template_sets(id) ON DELETE RESTRICT,
  CHECK (
    completion_status != 'COMPLETED'
    OR (executed_load IS NOT NULL AND executed_reps IS NOT NULL AND completed_at IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS template_set_latest_references (
  template_set_id        TEXT    PRIMARY KEY,
  latest_load            REAL    NOT NULL CHECK (latest_load >= 0 AND latest_load <= 2000),
  latest_reps            INTEGER NOT NULL CHECK (latest_reps >= 1 AND latest_reps <= 999),
  load_unit              TEXT    NOT NULL CHECK (load_unit IN ('kg', 'lb')),
  execution_date         TEXT    NOT NULL CHECK (execution_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  executed_at            TEXT    NOT NULL,
  source_session_id      TEXT    NOT NULL,
  source_session_set_id  TEXT    NOT NULL,
  updated_at             TEXT    NOT NULL,
  FOREIGN KEY (template_set_id) REFERENCES workout_template_sets(id) ON DELETE RESTRICT,
  FOREIGN KEY (source_session_id) REFERENCES workout_sessions(id) ON DELETE RESTRICT,
  FOREIGN KEY (source_session_set_id) REFERENCES session_sets(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS weekly_schedules (
  id             TEXT    PRIMARY KEY,
  day_of_week    INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  entry_type     TEXT    NOT NULL CHECK (entry_type IN ('WORKOUT', 'REST')),
  template_id    TEXT    NULL,
  display_order  INTEGER NOT NULL DEFAULT 1 CHECK (display_order >= 1),
  is_active      INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  notes          TEXT    NULL CHECK (notes IS NULL OR length(notes) <= 250),
  created_at     TEXT    NOT NULL,
  updated_at     TEXT    NOT NULL,
  deleted_at     TEXT    NULL,
  FOREIGN KEY (template_id) REFERENCES workout_templates(id) ON DELETE RESTRICT,
  CHECK (
    (entry_type = 'WORKOUT' AND template_id IS NOT NULL)
    OR
    (entry_type = 'REST' AND template_id IS NULL)
  )
);

CREATE TABLE IF NOT EXISTS calendar_day_overrides (
  id             TEXT    PRIMARY KEY,
  calendar_date  TEXT    NOT NULL CHECK (calendar_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  override_type  TEXT    NOT NULL CHECK (override_type IN ('SCHEDULED_WORKOUT', 'REST_DAY')),
  template_id    TEXT    NULL,
  display_order  INTEGER NOT NULL DEFAULT 1 CHECK (display_order >= 1),
  notes          TEXT    NULL CHECK (notes IS NULL OR length(notes) <= 250),
  created_at     TEXT    NOT NULL,
  updated_at     TEXT    NOT NULL,
  deleted_at     TEXT    NULL,
  FOREIGN KEY (template_id) REFERENCES workout_templates(id) ON DELETE RESTRICT,
  CHECK (
    (override_type = 'SCHEDULED_WORKOUT' AND template_id IS NOT NULL)
    OR
    (override_type = 'REST_DAY' AND template_id IS NULL)
  )
);

CREATE TABLE IF NOT EXISTS backup_audit_logs (
  id                   TEXT PRIMARY KEY,
  operation_type       TEXT NOT NULL CHECK (operation_type IN ('EXPORT_JSON', 'EXPORT_CSV', 'IMPORT_MERGE', 'IMPORT_REPLACE')),
  backup_version       TEXT NULL,
  schema_version       INTEGER NOT NULL,
  integrity_hash       TEXT NULL,
  records_summary_json TEXT NOT NULL,
  status               TEXT NOT NULL CHECK (status IN ('SUCCESS', 'REJECTED', 'ROLLED_BACK')),
  error_code           TEXT NULL,
  created_at           TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_exercises_active_normalized_name
  ON exercises (normalized_name)
  WHERE status = 'ACTIVE' AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_exercises_search
  ON exercises (status, muscle_group, equipment, normalized_name)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_workout_templates_status_updated
  ON workout_templates (status, updated_at DESC)
  WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_template_exercises_order
  ON workout_template_exercises (template_id, display_order)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_template_exercises_exercise
  ON workout_template_exercises (exercise_id)
  WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_template_sets_order
  ON workout_template_sets (template_exercise_id, set_order)
  WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_workout_sessions_single_in_progress
  ON workout_sessions (status)
  WHERE status = 'IN_PROGRESS' AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_workout_sessions_date_status
  ON workout_sessions (session_date DESC, status, completed_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_workout_sessions_template_chronological
  ON workout_sessions (source_template_id, session_date DESC, completed_at DESC, started_at DESC)
  WHERE status = 'COMPLETED' AND source_template_id IS NOT NULL AND deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_session_exercises_order
  ON session_exercises (session_id, display_order)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_session_exercises_analytics
  ON session_exercises (exercise_id, session_id)
  WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_session_sets_order
  ON session_sets (session_exercise_id, set_number)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_session_sets_source_template_set
  ON session_sets (source_template_set_id, completion_status, updated_at DESC, id DESC)
  WHERE source_template_set_id IS NOT NULL AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_latest_ref_source_session
  ON template_set_latest_references (source_session_id);

CREATE INDEX IF NOT EXISTS idx_weekly_schedules_day_active
  ON weekly_schedules (day_of_week, is_active, display_order)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_calendar_day_overrides_date
  ON calendar_day_overrides (calendar_date, override_type, display_order)
  WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_calendar_day_overrides_single_rest
  ON calendar_day_overrides (calendar_date)
  WHERE override_type = 'REST_DAY' AND deleted_at IS NULL;
`;

export const MIGRATION_0001_INITIAL_SCHEMA: MigrationDefinition = {
  version: 1,
  name: '0001_initial_schema',
  sql: SQL,
};
