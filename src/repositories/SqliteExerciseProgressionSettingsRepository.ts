import { createAppError } from '@/domain';
import type {
  ExerciseProgressionSettings,
  ExerciseProgressionSettingsRepository,
  LoadUnit,
  UpsertExerciseProgressionSettingsInput,
} from '@/domain';

import type { RepositoryDeps } from './helpers';

interface ExerciseProgressionSettingsRow {
  readonly exercise_id: string;
  readonly target_reps_min: number;
  readonly target_reps_max: number;
  readonly weight_increment: number;
  readonly load_unit: LoadUnit;
  readonly dismissed_suggestion_signature: string | null;
  readonly dismissed_at: string | null;
  readonly created_at: string;
  readonly updated_at: string;
}

function mapRow(row: ExerciseProgressionSettingsRow): ExerciseProgressionSettings {
  return {
    exerciseId: row.exercise_id,
    targetRepsMin: row.target_reps_min,
    targetRepsMax: row.target_reps_max,
    weightIncrement: row.weight_increment,
    loadUnit: row.load_unit,
    dismissedSuggestionSignature: row.dismissed_suggestion_signature,
    dismissedAt: row.dismissed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function validateSettingsRange(input: UpsertExerciseProgressionSettingsInput): void {
  if (
    !Number.isInteger(input.targetRepsMin) ||
    input.targetRepsMin < 1 ||
    input.targetRepsMin > 999
  ) {
    throw createAppError('ERR-VAL-003', 'limite inferior da faixa alvo (1–999)');
  }
  if (
    !Number.isInteger(input.targetRepsMax) ||
    input.targetRepsMax < input.targetRepsMin ||
    input.targetRepsMax > 999
  ) {
    throw createAppError('ERR-VAL-003', 'limite superior deve ser >= limite inferior e <= 999');
  }
  if (
    typeof input.weightIncrement !== 'number' ||
    !Number.isFinite(input.weightIncrement) ||
    input.weightIncrement <= 0 ||
    input.weightIncrement > 100
  ) {
    throw createAppError('ERR-VAL-004', 'incremento deve ser maior que 0 e no máximo 100');
  }
}

export class SqliteExerciseProgressionSettingsRepository implements ExerciseProgressionSettingsRepository {
  constructor(private readonly deps: RepositoryDeps) {}

  async findByExerciseId(exerciseId: string): Promise<ExerciseProgressionSettings | null> {
    const row = await this.deps.executor.getFirst<ExerciseProgressionSettingsRow>(
      `SELECT exercise_id, target_reps_min, target_reps_max, weight_increment, load_unit,
              dismissed_suggestion_signature, dismissed_at, created_at, updated_at
       FROM exercise_progression_settings
       WHERE exercise_id = ?;`,
      [exerciseId],
    );
    return row ? mapRow(row) : null;
  }

  async upsert(
    input: UpsertExerciseProgressionSettingsInput,
  ): Promise<ExerciseProgressionSettings> {
    validateSettingsRange(input);
    const now = this.deps.clock();
    const shouldClear = input.clearDismissal === true;

    await this.deps.executor.run(
      `INSERT INTO exercise_progression_settings (
         exercise_id, target_reps_min, target_reps_max, weight_increment, load_unit,
         dismissed_suggestion_signature, dismissed_at, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, NULL, NULL, ?, ?)
       ON CONFLICT(exercise_id) DO UPDATE SET
         target_reps_min = excluded.target_reps_min,
         target_reps_max = excluded.target_reps_max,
         weight_increment = excluded.weight_increment,
         load_unit = excluded.load_unit,
         dismissed_suggestion_signature = CASE WHEN ? = 1 THEN NULL ELSE exercise_progression_settings.dismissed_suggestion_signature END,
         dismissed_at = CASE WHEN ? = 1 THEN NULL ELSE exercise_progression_settings.dismissed_at END,
         updated_at = excluded.updated_at;`,
      [
        input.exerciseId,
        input.targetRepsMin,
        input.targetRepsMax,
        Math.round(input.weightIncrement * 100) / 100,
        input.loadUnit,
        now,
        now,
        shouldClear ? 1 : 0,
        shouldClear ? 1 : 0,
      ],
    );

    const saved = await this.findByExerciseId(input.exerciseId);
    if (!saved) {
      throw createAppError('ERR-INT-001', 'configuração de progressão não encontrada após salvar');
    }
    return saved;
  }

  async dismissSuggestion(
    exerciseId: string,
    signature: string,
    dismissedAt: string,
  ): Promise<ExerciseProgressionSettings> {
    const now = this.deps.clock();
    const existing = await this.findByExerciseId(exerciseId);

    if (existing) {
      await this.deps.executor.run(
        `UPDATE exercise_progression_settings
         SET dismissed_suggestion_signature = ?, dismissed_at = ?, updated_at = ?
         WHERE exercise_id = ?;`,
        [signature, dismissedAt, now, exerciseId],
      );
    } else {
      const exercise = await this.deps.executor.getFirst<{ default_load_unit: LoadUnit }>(
        'SELECT default_load_unit FROM exercises WHERE id = ?;',
        [exerciseId],
      );
      if (!exercise) {
        throw createAppError('ERR-DOM-NOT-FOUND', 'exercício');
      }
      const unit: LoadUnit = exercise.default_load_unit;
      const defaultIncrement = unit === 'lb' ? 5 : 2.5;
      await this.deps.executor.run(
        `INSERT INTO exercise_progression_settings (
           exercise_id, target_reps_min, target_reps_max, weight_increment, load_unit,
           dismissed_suggestion_signature, dismissed_at, created_at, updated_at
         ) VALUES (?, 8, 12, ?, ?, ?, ?, ?, ?);`,
        [exerciseId, defaultIncrement, unit, signature, dismissedAt, now, now],
      );
    }

    const updated = await this.findByExerciseId(exerciseId);
    if (!updated) {
      throw createAppError('ERR-INT-001', 'configuração de progressão não encontrada');
    }
    return updated;
  }

  async clearDismissal(exerciseId: string): Promise<void> {
    const now = this.deps.clock();
    await this.deps.executor.run(
      `UPDATE exercise_progression_settings
       SET dismissed_suggestion_signature = NULL, dismissed_at = NULL, updated_at = ?
       WHERE exercise_id = ?;`,
      [now, exerciseId],
    );
  }

  async listAllRecords(): Promise<ExerciseProgressionSettings[]> {
    const rows = await this.deps.executor.getAll<ExerciseProgressionSettingsRow>(
      `SELECT exercise_id, target_reps_min, target_reps_max, weight_increment, load_unit,
              dismissed_suggestion_signature, dismissed_at, created_at, updated_at
       FROM exercise_progression_settings
       ORDER BY exercise_id ASC;`,
    );
    return rows.map(mapRow);
  }

  async insertRecord(record: ExerciseProgressionSettings): Promise<void> {
    await this.deps.executor.run(
      `INSERT INTO exercise_progression_settings (
         exercise_id, target_reps_min, target_reps_max, weight_increment, load_unit,
         dismissed_suggestion_signature, dismissed_at, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        record.exerciseId,
        record.targetRepsMin,
        record.targetRepsMax,
        record.weightIncrement,
        record.loadUnit,
        record.dismissedSuggestionSignature,
        record.dismissedAt,
        record.createdAt,
        record.updatedAt,
      ],
    );
  }
}
