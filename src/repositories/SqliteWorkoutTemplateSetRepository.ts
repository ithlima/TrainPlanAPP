import { createAppError } from '@/domain';
import type {
  LoadUnit,
  NewWorkoutTemplateSetInput,
  StructuralChangeOptions,
  WorkoutTemplateSet,
  WorkoutTemplateSetPrescriptionInput,
  WorkoutTemplateSetRepository,
} from '@/domain';

import type { RepositoryDeps } from './helpers';
import {
  assertNextOrder,
  assertStructuralConfirmation,
  bumpTemplateVersionIfNeeded,
  getTemplateIdByExercise,
  reorderWithTempShift,
  resolveId,
  validateAndNormalizeLoad,
  validateOrderedIdsMatch,
  validateReps,
} from './helpers';

interface WorkoutTemplateSetRow {
  readonly id: string;
  readonly template_exercise_id: string;
  readonly set_order: number;
  readonly initial_load: number;
  readonly initial_reps: number;
  readonly load_unit: LoadUnit;
  readonly created_at: string;
  readonly updated_at: string;
  readonly deleted_at: string | null;
}

function mapRow(row: WorkoutTemplateSetRow): WorkoutTemplateSet {
  return {
    id: row.id,
    templateExerciseId: row.template_exercise_id,
    setOrder: row.set_order,
    initialLoad: row.initial_load,
    initialReps: row.initial_reps,
    loadUnit: row.load_unit,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

const SELECT_COLUMNS = `
  id, template_exercise_id, set_order, initial_load, initial_reps,
  load_unit, created_at, updated_at, deleted_at
`;

export class SqliteWorkoutTemplateSetRepository implements WorkoutTemplateSetRepository {
  constructor(private readonly deps: RepositoryDeps) {}

  async add(
    input: NewWorkoutTemplateSetInput,
    options: StructuralChangeOptions,
  ): Promise<WorkoutTemplateSet> {
    const initialLoad = validateAndNormalizeLoad(input.initialLoad);
    const initialReps = validateReps(input.initialReps);
    const id = resolveId(input.id);

    return this.deps.atomic(async (tx) => {
      const parent = await getTemplateIdByExercise(tx, input.templateExerciseId);
      if (parent.templateStatus !== 'DRAFT') {
        assertStructuralConfirmation(options);
      }

      const defaultUnitRow = await tx.getFirst<{ default_unit_snapshot: LoadUnit }>(
        'SELECT default_unit_snapshot FROM workout_template_exercises WHERE id = ?;',
        [input.templateExerciseId],
      );
      const loadUnit: LoadUnit = input.loadUnit ?? defaultUnitRow?.default_unit_snapshot ?? 'kg';
      const setOrder = await assertNextOrder(
        tx,
        'SELECT MAX(set_order) AS max_order FROM workout_template_sets WHERE template_exercise_id = ? AND deleted_at IS NULL;',
        input.templateExerciseId,
      );
      const now = this.deps.clock();

      await tx.run(
        `INSERT INTO workout_template_sets (
          id, template_exercise_id, set_order, initial_load, initial_reps,
          load_unit, created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL);`,
        [id, input.templateExerciseId, setOrder, initialLoad, initialReps, loadUnit, now, now],
      );

      await bumpTemplateVersionIfNeeded(tx, parent.templateId, parent.templateStatus, options, now);

      const created = await tx.getFirst<WorkoutTemplateSetRow>(
        `SELECT ${SELECT_COLUMNS} FROM workout_template_sets WHERE id = ?;`,
        [id],
      );
      if (!created) {
        throw createAppError('ERR-INT-001', 'falha ao reler série do modelo');
      }
      return mapRow(created);
    });
  }

  async findById(id: string): Promise<WorkoutTemplateSet | null> {
    const row = await this.deps.executor.getFirst<WorkoutTemplateSetRow>(
      `SELECT ${SELECT_COLUMNS} FROM workout_template_sets WHERE id = ?;`,
      [id],
    );
    return row ? mapRow(row) : null;
  }

  async listByTemplateExercise(templateExerciseId: string): Promise<WorkoutTemplateSet[]> {
    const rows = await this.deps.executor.getAll<WorkoutTemplateSetRow>(
      `SELECT ${SELECT_COLUMNS}
       FROM workout_template_sets
       WHERE template_exercise_id = ? AND deleted_at IS NULL
       ORDER BY set_order ASC, id ASC;`,
      [templateExerciseId],
    );
    return rows.map(mapRow);
  }

  /** Edição não-estrutural da prescrição inicial: nunca toca em `template_set_latest_references`. */
  async updatePrescription(
    id: string,
    input: WorkoutTemplateSetPrescriptionInput,
  ): Promise<WorkoutTemplateSet> {
    const current = await this.findById(id);
    if (!current || current.deletedAt !== null) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'série do modelo');
    }
    const initialLoad =
      input.initialLoad !== undefined
        ? validateAndNormalizeLoad(input.initialLoad)
        : current.initialLoad;
    const initialReps =
      input.initialReps !== undefined ? validateReps(input.initialReps) : current.initialReps;
    const loadUnit = input.loadUnit ?? current.loadUnit;
    const now = this.deps.clock();

    await this.deps.executor.run(
      `UPDATE workout_template_sets
       SET initial_load = ?, initial_reps = ?, load_unit = ?, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL;`,
      [initialLoad, initialReps, loadUnit, now, id],
    );

    const updated = await this.findById(id);
    if (!updated) {
      throw createAppError('ERR-INT-001', 'falha ao reler prescrição atualizada');
    }
    return updated;
  }

  async reorder(
    templateExerciseId: string,
    orderedIds: readonly string[],
    options: StructuralChangeOptions,
  ): Promise<WorkoutTemplateSet[]> {
    return this.deps.atomic(async (tx) => {
      const parent = await getTemplateIdByExercise(tx, templateExerciseId);
      if (parent.templateStatus !== 'DRAFT') {
        assertStructuralConfirmation(options);
      }

      const currentRows = await tx.getAll<{ id: string }>(
        `SELECT id FROM workout_template_sets
         WHERE template_exercise_id = ? AND deleted_at IS NULL
         ORDER BY set_order ASC, id ASC;`,
        [templateExerciseId],
      );
      validateOrderedIdsMatch(
        currentRows.map((row) => row.id),
        orderedIds,
      );

      const now = this.deps.clock();
      await reorderWithTempShift(tx, 'workout_template_sets', 'set_order', orderedIds, now);
      await bumpTemplateVersionIfNeeded(tx, parent.templateId, parent.templateStatus, options, now);

      const updatedRows = await tx.getAll<WorkoutTemplateSetRow>(
        `SELECT ${SELECT_COLUMNS}
         FROM workout_template_sets
         WHERE template_exercise_id = ? AND deleted_at IS NULL
         ORDER BY set_order ASC, id ASC;`,
        [templateExerciseId],
      );
      return updatedRows.map(mapRow);
    });
  }

  async softDelete(id: string, options: StructuralChangeOptions): Promise<void> {
    await this.deps.atomic(async (tx) => {
      const current = await tx.getFirst<WorkoutTemplateSetRow>(
        `SELECT ${SELECT_COLUMNS} FROM workout_template_sets WHERE id = ? AND deleted_at IS NULL;`,
        [id],
      );
      if (!current) {
        throw createAppError('ERR-DOM-NOT-FOUND', 'série do modelo');
      }
      const parent = await getTemplateIdByExercise(tx, current.template_exercise_id);
      if (parent.templateStatus !== 'DRAFT') {
        assertStructuralConfirmation(options);
      }

      const now = this.deps.clock();
      await tx.run('DELETE FROM template_set_latest_references WHERE template_set_id = ?;', [id]);
      await tx.run(
        'UPDATE workout_template_sets SET deleted_at = ?, updated_at = ? WHERE id = ?;',
        [now, now, id],
      );

      const remaining = await tx.getAll<{ id: string }>(
        `SELECT id FROM workout_template_sets
         WHERE template_exercise_id = ? AND deleted_at IS NULL
         ORDER BY set_order ASC, id ASC;`,
        [current.template_exercise_id],
      );
      await reorderWithTempShift(
        tx,
        'workout_template_sets',
        'set_order',
        remaining.map((row) => row.id),
        now,
      );
      await bumpTemplateVersionIfNeeded(tx, parent.templateId, parent.templateStatus, options, now);
    });
  }

  async listAllRecords(): Promise<WorkoutTemplateSet[]> {
    const rows = await this.deps.executor.getAll<WorkoutTemplateSetRow>(
      `SELECT ${SELECT_COLUMNS} FROM workout_template_sets ORDER BY id ASC;`,
    );
    return rows.map(mapRow);
  }

  async insertRecord(record: WorkoutTemplateSet): Promise<void> {
    await this.deps.executor.run(
      `INSERT INTO workout_template_sets (
        id, template_exercise_id, set_order, initial_load, initial_reps,
        load_unit, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        record.id,
        record.templateExerciseId,
        record.setOrder,
        record.initialLoad,
        record.initialReps,
        record.loadUnit,
        record.createdAt,
        record.updatedAt,
        record.deletedAt,
      ],
    );
  }
}
