import { createAppError } from '@/domain';
import type {
  LoadModality,
  LoadUnit,
  NewWorkoutTemplateExerciseInput,
  StructuralChangeOptions,
  WorkoutTemplateExercise,
  WorkoutTemplateExerciseRepository,
} from '@/domain';

import type { RepositoryDeps } from './helpers';
import {
  assertNextOrder,
  assertStructuralConfirmation,
  bumpTemplateVersionIfNeeded,
  getTemplateStatus,
  normalizeOptionalNotes,
  reorderWithTempShift,
  resolveId,
  validateOrderedIdsMatch,
} from './helpers';

interface WorkoutTemplateExerciseRow {
  readonly id: string;
  readonly template_id: string;
  readonly exercise_id: string;
  readonly exercise_name_snapshot: string;
  readonly muscle_group_snapshot: string;
  readonly equipment_snapshot: string;
  readonly load_modality_snapshot: LoadModality;
  readonly default_unit_snapshot: LoadUnit;
  readonly display_order: number;
  readonly notes: string | null;
  readonly created_at: string;
  readonly updated_at: string;
  readonly deleted_at: string | null;
}

interface ExerciseSnapshotSource {
  readonly name: string;
  readonly muscle_group: string;
  readonly equipment: string;
  readonly load_modality: LoadModality;
  readonly default_load_unit: LoadUnit;
}

function mapRow(row: WorkoutTemplateExerciseRow): WorkoutTemplateExercise {
  return {
    id: row.id,
    templateId: row.template_id,
    exerciseId: row.exercise_id,
    exerciseNameSnapshot: row.exercise_name_snapshot,
    muscleGroupSnapshot: row.muscle_group_snapshot,
    equipmentSnapshot: row.equipment_snapshot,
    loadModalitySnapshot: row.load_modality_snapshot,
    defaultUnitSnapshot: row.default_unit_snapshot,
    displayOrder: row.display_order,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

const SELECT_COLUMNS = `
  id, template_id, exercise_id, exercise_name_snapshot, muscle_group_snapshot,
  equipment_snapshot, load_modality_snapshot, default_unit_snapshot,
  display_order, notes, created_at, updated_at, deleted_at
`;

export class SqliteWorkoutTemplateExerciseRepository implements WorkoutTemplateExerciseRepository {
  constructor(private readonly deps: RepositoryDeps) {}

  async add(
    input: NewWorkoutTemplateExerciseInput,
    options: StructuralChangeOptions,
  ): Promise<WorkoutTemplateExercise> {
    const notes = normalizeOptionalNotes(input.notes, 500);
    const id = resolveId(input.id);

    return this.deps.atomic(async (tx) => {
      const templateStatus = await getTemplateStatus(tx, input.templateId);
      if (templateStatus !== 'DRAFT') {
        assertStructuralConfirmation(options);
      }

      const exercise = await tx.getFirst<ExerciseSnapshotSource>(
        `SELECT name, muscle_group, equipment, load_modality, default_load_unit
         FROM exercises
         WHERE id = ? AND deleted_at IS NULL;`,
        [input.exerciseId],
      );
      if (!exercise) {
        throw createAppError('ERR-DOM-NOT-FOUND', 'exercício');
      }

      const displayOrder = await assertNextOrder(
        tx,
        'SELECT MAX(display_order) AS max_order FROM workout_template_exercises WHERE template_id = ? AND deleted_at IS NULL;',
        input.templateId,
      );
      const now = this.deps.clock();

      await tx.run(
        `INSERT INTO workout_template_exercises (
          id, template_id, exercise_id, exercise_name_snapshot, muscle_group_snapshot,
          equipment_snapshot, load_modality_snapshot, default_unit_snapshot,
          display_order, notes, created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL);`,
        [
          id,
          input.templateId,
          input.exerciseId,
          exercise.name,
          exercise.muscle_group,
          exercise.equipment,
          exercise.load_modality,
          exercise.default_load_unit,
          displayOrder,
          notes,
          now,
          now,
        ],
      );

      await bumpTemplateVersionIfNeeded(tx, input.templateId, templateStatus, options, now);

      const created = await tx.getFirst<WorkoutTemplateExerciseRow>(
        `SELECT ${SELECT_COLUMNS} FROM workout_template_exercises WHERE id = ?;`,
        [id],
      );
      if (!created) {
        throw createAppError('ERR-INT-001', 'falha ao reler exercício do modelo');
      }
      return mapRow(created);
    });
  }

  async findById(id: string): Promise<WorkoutTemplateExercise | null> {
    const row = await this.deps.executor.getFirst<WorkoutTemplateExerciseRow>(
      `SELECT ${SELECT_COLUMNS} FROM workout_template_exercises WHERE id = ?;`,
      [id],
    );
    return row ? mapRow(row) : null;
  }

  async listByTemplate(templateId: string): Promise<WorkoutTemplateExercise[]> {
    const rows = await this.deps.executor.getAll<WorkoutTemplateExerciseRow>(
      `SELECT ${SELECT_COLUMNS}
       FROM workout_template_exercises
       WHERE template_id = ? AND deleted_at IS NULL
       ORDER BY display_order ASC, id ASC;`,
      [templateId],
    );
    return rows.map(mapRow);
  }

  async updateNotes(id: string, notes: string | null): Promise<WorkoutTemplateExercise> {
    const current = await this.findById(id);
    if (!current || current.deletedAt !== null) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'exercício do modelo');
    }
    const normalized = normalizeOptionalNotes(notes, 500);
    const now = this.deps.clock();
    await this.deps.executor.run(
      'UPDATE workout_template_exercises SET notes = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL;',
      [normalized, now, id],
    );
    const updated = await this.findById(id);
    if (!updated) {
      throw createAppError('ERR-INT-001', 'falha ao reler exercício do modelo');
    }
    return updated;
  }

  async reorder(
    templateId: string,
    orderedIds: readonly string[],
    options: StructuralChangeOptions,
  ): Promise<WorkoutTemplateExercise[]> {
    return this.deps.atomic(async (tx) => {
      const templateStatus = await getTemplateStatus(tx, templateId);
      if (templateStatus !== 'DRAFT') {
        assertStructuralConfirmation(options);
      }

      const currentRows = await tx.getAll<{ id: string }>(
        `SELECT id FROM workout_template_exercises
         WHERE template_id = ? AND deleted_at IS NULL
         ORDER BY display_order ASC, id ASC;`,
        [templateId],
      );
      validateOrderedIdsMatch(
        currentRows.map((row) => row.id),
        orderedIds,
      );

      const now = this.deps.clock();
      await reorderWithTempShift(
        tx,
        'workout_template_exercises',
        'display_order',
        orderedIds,
        now,
      );
      await bumpTemplateVersionIfNeeded(tx, templateId, templateStatus, options, now);

      const updatedRows = await tx.getAll<WorkoutTemplateExerciseRow>(
        `SELECT ${SELECT_COLUMNS}
         FROM workout_template_exercises
         WHERE template_id = ? AND deleted_at IS NULL
         ORDER BY display_order ASC, id ASC;`,
        [templateId],
      );
      return updatedRows.map(mapRow);
    });
  }

  async softDelete(id: string, options: StructuralChangeOptions): Promise<void> {
    await this.deps.atomic(async (tx) => {
      const current = await tx.getFirst<WorkoutTemplateExerciseRow>(
        `SELECT ${SELECT_COLUMNS} FROM workout_template_exercises WHERE id = ? AND deleted_at IS NULL;`,
        [id],
      );
      if (!current) {
        throw createAppError('ERR-DOM-NOT-FOUND', 'exercício do modelo');
      }
      const templateStatus = await getTemplateStatus(tx, current.template_id);
      if (templateStatus !== 'DRAFT') {
        assertStructuralConfirmation(options);
      }

      const now = this.deps.clock();
      // Remove apenas as referências derivadas das séries deste exercício — nunca o histórico.
      await tx.run(
        `DELETE FROM template_set_latest_references
         WHERE template_set_id IN (
           SELECT id FROM workout_template_sets WHERE template_exercise_id = ?
         );`,
        [id],
      );
      await tx.run(
        `UPDATE workout_template_sets
         SET deleted_at = ?, updated_at = ?
         WHERE template_exercise_id = ? AND deleted_at IS NULL;`,
        [now, now, id],
      );
      await tx.run(
        'UPDATE workout_template_exercises SET deleted_at = ?, updated_at = ? WHERE id = ?;',
        [now, now, id],
      );

      const remaining = await tx.getAll<{ id: string }>(
        `SELECT id FROM workout_template_exercises
         WHERE template_id = ? AND deleted_at IS NULL
         ORDER BY display_order ASC, id ASC;`,
        [current.template_id],
      );
      await reorderWithTempShift(
        tx,
        'workout_template_exercises',
        'display_order',
        remaining.map((row) => row.id),
        now,
      );
      await bumpTemplateVersionIfNeeded(tx, current.template_id, templateStatus, options, now);
    });
  }

  async listAllRecords(): Promise<WorkoutTemplateExercise[]> {
    const rows = await this.deps.executor.getAll<WorkoutTemplateExerciseRow>(
      `SELECT ${SELECT_COLUMNS} FROM workout_template_exercises ORDER BY id ASC;`,
    );
    return rows.map(mapRow);
  }

  async insertRecord(record: WorkoutTemplateExercise): Promise<void> {
    await this.deps.executor.run(
      `INSERT INTO workout_template_exercises (
        id, template_id, exercise_id, exercise_name_snapshot, muscle_group_snapshot,
        equipment_snapshot, load_modality_snapshot, default_unit_snapshot,
        display_order, notes, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        record.id,
        record.templateId,
        record.exerciseId,
        record.exerciseNameSnapshot,
        record.muscleGroupSnapshot,
        record.equipmentSnapshot,
        record.loadModalitySnapshot,
        record.defaultUnitSnapshot,
        record.displayOrder,
        record.notes,
        record.createdAt,
        record.updatedAt,
        record.deletedAt,
      ],
    );
  }
}
