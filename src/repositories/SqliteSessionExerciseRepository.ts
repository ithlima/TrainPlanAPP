import { createAppError } from '@/domain';
import type {
  LoadModality,
  NewSessionExerciseInput,
  SessionExercise,
  SessionExerciseRepository,
} from '@/domain';

import type { RepositoryDeps } from './helpers';
import {
  assertNextOrder,
  assertSessionMutable,
  normalizeOptionalNotes,
  reorderWithTempShift,
  resolveId,
  validateOrderedIdsMatch,
} from './helpers';

interface SessionExerciseRow {
  readonly id: string;
  readonly session_id: string;
  readonly exercise_id: string;
  readonly source_template_exercise_id: string | null;
  readonly exercise_name_snapshot: string;
  readonly muscle_group_snapshot: string;
  readonly equipment_snapshot: string;
  readonly load_modality_snapshot: LoadModality;
  readonly display_order: number;
  readonly notes: string | null;
  readonly created_at: string;
  readonly updated_at: string;
  readonly deleted_at: string | null;
}

interface ExerciseCatalogRow {
  readonly name: string;
  readonly muscle_group: string;
  readonly equipment: string;
  readonly load_modality: LoadModality;
}

function mapRow(row: SessionExerciseRow): SessionExercise {
  return {
    id: row.id,
    sessionId: row.session_id,
    exerciseId: row.exercise_id,
    sourceTemplateExerciseId: row.source_template_exercise_id,
    exerciseNameSnapshot: row.exercise_name_snapshot,
    muscleGroupSnapshot: row.muscle_group_snapshot,
    equipmentSnapshot: row.equipment_snapshot,
    loadModalitySnapshot: row.load_modality_snapshot,
    displayOrder: row.display_order,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

const SELECT_COLUMNS = `
  id, session_id, exercise_id, source_template_exercise_id, exercise_name_snapshot,
  muscle_group_snapshot, equipment_snapshot, load_modality_snapshot,
  display_order, notes, created_at, updated_at, deleted_at
`;

export class SqliteSessionExerciseRepository implements SessionExerciseRepository {
  constructor(private readonly deps: RepositoryDeps) {}

  async add(input: NewSessionExerciseInput): Promise<SessionExercise> {
    const notes = normalizeOptionalNotes(input.notes, 500);
    const id = resolveId(input.id);

    return this.deps.atomic(async (tx) => {
      await assertSessionMutable(tx, input.sessionId);

      let snapshot = input.snapshot;
      if (!snapshot) {
        const catalog = await tx.getFirst<ExerciseCatalogRow>(
          'SELECT name, muscle_group, equipment, load_modality FROM exercises WHERE id = ?;',
          [input.exerciseId],
        );
        if (!catalog) {
          throw createAppError('ERR-DOM-NOT-FOUND', 'exercício');
        }
        snapshot = {
          exerciseNameSnapshot: catalog.name,
          muscleGroupSnapshot: catalog.muscle_group,
          equipmentSnapshot: catalog.equipment,
          loadModalitySnapshot: catalog.load_modality,
        };
      }

      const displayOrder = await assertNextOrder(
        tx,
        'SELECT MAX(display_order) AS max_order FROM session_exercises WHERE session_id = ? AND deleted_at IS NULL;',
        input.sessionId,
      );
      const now = this.deps.clock();

      await tx.run(
        `INSERT INTO session_exercises (
          id, session_id, exercise_id, source_template_exercise_id, exercise_name_snapshot,
          muscle_group_snapshot, equipment_snapshot, load_modality_snapshot,
          display_order, notes, created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL);`,
        [
          id,
          input.sessionId,
          input.exerciseId,
          input.sourceTemplateExerciseId ?? null,
          snapshot.exerciseNameSnapshot,
          snapshot.muscleGroupSnapshot,
          snapshot.equipmentSnapshot,
          snapshot.loadModalitySnapshot,
          displayOrder,
          notes,
          now,
          now,
        ],
      );

      const created = await tx.getFirst<SessionExerciseRow>(
        `SELECT ${SELECT_COLUMNS} FROM session_exercises WHERE id = ?;`,
        [id],
      );
      if (!created) {
        throw createAppError('ERR-INT-001', 'falha ao reler exercício da sessão');
      }
      return mapRow(created);
    });
  }

  async findById(id: string): Promise<SessionExercise | null> {
    const row = await this.deps.executor.getFirst<SessionExerciseRow>(
      `SELECT ${SELECT_COLUMNS} FROM session_exercises WHERE id = ?;`,
      [id],
    );
    return row ? mapRow(row) : null;
  }

  async listBySession(sessionId: string): Promise<SessionExercise[]> {
    const rows = await this.deps.executor.getAll<SessionExerciseRow>(
      `SELECT ${SELECT_COLUMNS}
       FROM session_exercises
       WHERE session_id = ? AND deleted_at IS NULL
       ORDER BY display_order ASC, id ASC;`,
      [sessionId],
    );
    return rows.map(mapRow);
  }

  async updateNotes(id: string, notes: string | null): Promise<SessionExercise> {
    const current = await this.findById(id);
    if (!current || current.deletedAt !== null) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'exercício da sessão');
    }
    await assertSessionMutable(this.deps.executor, current.sessionId);
    const normalized = normalizeOptionalNotes(notes, 500);
    const now = this.deps.clock();
    await this.deps.executor.run(
      'UPDATE session_exercises SET notes = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL;',
      [normalized, now, id],
    );
    const updated = await this.findById(id);
    if (!updated) {
      throw createAppError('ERR-INT-001', 'falha ao reler exercício da sessão');
    }
    return updated;
  }

  async reorder(sessionId: string, orderedIds: readonly string[]): Promise<SessionExercise[]> {
    return this.deps.atomic(async (tx) => {
      await assertSessionMutable(tx, sessionId);

      const currentRows = await tx.getAll<{ id: string }>(
        `SELECT id FROM session_exercises
         WHERE session_id = ? AND deleted_at IS NULL
         ORDER BY display_order ASC, id ASC;`,
        [sessionId],
      );
      validateOrderedIdsMatch(
        currentRows.map((row) => row.id),
        orderedIds,
      );

      const now = this.deps.clock();
      await reorderWithTempShift(tx, 'session_exercises', 'display_order', orderedIds, now);

      const updatedRows = await tx.getAll<SessionExerciseRow>(
        `SELECT ${SELECT_COLUMNS}
         FROM session_exercises
         WHERE session_id = ? AND deleted_at IS NULL
         ORDER BY display_order ASC, id ASC;`,
        [sessionId],
      );
      return updatedRows.map(mapRow);
    });
  }

  async softDelete(id: string): Promise<void> {
    await this.deps.atomic(async (tx) => {
      const current = await tx.getFirst<SessionExerciseRow>(
        `SELECT ${SELECT_COLUMNS} FROM session_exercises WHERE id = ? AND deleted_at IS NULL;`,
        [id],
      );
      if (!current) {
        throw createAppError('ERR-DOM-NOT-FOUND', 'exercício da sessão');
      }
      await assertSessionMutable(tx, current.session_id);

      const now = this.deps.clock();
      await tx.run(
        `UPDATE session_sets
         SET deleted_at = ?, updated_at = ?
         WHERE session_exercise_id = ? AND deleted_at IS NULL;`,
        [now, now, id],
      );
      await tx.run('UPDATE session_exercises SET deleted_at = ?, updated_at = ? WHERE id = ?;', [
        now,
        now,
        id,
      ]);

      const remaining = await tx.getAll<{ id: string }>(
        `SELECT id FROM session_exercises
         WHERE session_id = ? AND deleted_at IS NULL
         ORDER BY display_order ASC, id ASC;`,
        [current.session_id],
      );
      await reorderWithTempShift(
        tx,
        'session_exercises',
        'display_order',
        remaining.map((row) => row.id),
        now,
      );
    });
  }

  async listAllRecords(): Promise<SessionExercise[]> {
    const rows = await this.deps.executor.getAll<SessionExerciseRow>(
      `SELECT ${SELECT_COLUMNS} FROM session_exercises ORDER BY id ASC;`,
    );
    return rows.map(mapRow);
  }

  async insertRecord(record: SessionExercise): Promise<void> {
    await this.deps.executor.run(
      `INSERT INTO session_exercises (
        id, session_id, exercise_id, source_template_exercise_id, exercise_name_snapshot,
        muscle_group_snapshot, equipment_snapshot, load_modality_snapshot,
        display_order, notes, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        record.id,
        record.sessionId,
        record.exerciseId,
        record.sourceTemplateExerciseId,
        record.exerciseNameSnapshot,
        record.muscleGroupSnapshot,
        record.equipmentSnapshot,
        record.loadModalitySnapshot,
        record.displayOrder,
        record.notes,
        record.createdAt,
        record.updatedAt,
        record.deletedAt,
      ],
    );
  }
}
