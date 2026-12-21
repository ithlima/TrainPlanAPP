import { createAppError } from '@/domain';
import type {
  HistoricalRectificationOptions,
  LoadUnit,
  NewSessionSetInput,
  PlannedSource,
  SessionSet,
  SessionSetExecutionInput,
  SessionSetRectificationInput,
  SessionSetRepository,
  SetCompletionStatus,
} from '@/domain';

import type { RepositoryDeps } from './helpers';
import {
  assertHistoricalRectificationConfirmation,
  assertNextOrder,
  assertSessionMutable,
  getSessionStatusBySessionExercise,
  normalizeOptionalNotes,
  reorderWithTempShift,
  resolveId,
  validateAndNormalizeLoad,
  validateOrderedIdsMatch,
  validateReps,
} from './helpers';

interface SessionSetRow {
  readonly id: string;
  readonly session_exercise_id: string;
  readonly set_number: number;
  readonly planned_load: number | null;
  readonly planned_reps: number | null;
  readonly planned_source: PlannedSource;
  readonly executed_load: number | null;
  readonly executed_reps: number | null;
  readonly load_unit: LoadUnit;
  readonly source_template_set_id: string | null;
  readonly completion_status: SetCompletionStatus;
  readonly completed_at: string | null;
  readonly notes: string | null;
  readonly created_at: string;
  readonly updated_at: string;
  readonly deleted_at: string | null;
}

function mapRow(row: SessionSetRow): SessionSet {
  return {
    id: row.id,
    sessionExerciseId: row.session_exercise_id,
    setNumber: row.set_number,
    plannedLoad: row.planned_load,
    plannedReps: row.planned_reps,
    plannedSource: row.planned_source,
    executedLoad: row.executed_load,
    executedReps: row.executed_reps,
    loadUnit: row.load_unit,
    sourceTemplateSetId: row.source_template_set_id,
    completionStatus: row.completion_status,
    completedAt: row.completed_at,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

const SELECT_COLUMNS = `
  id, session_exercise_id, set_number, planned_load, planned_reps, planned_source,
  executed_load, executed_reps, load_unit, source_template_set_id,
  completion_status, completed_at, notes, created_at, updated_at, deleted_at
`;

export class SqliteSessionSetRepository implements SessionSetRepository {
  constructor(private readonly deps: RepositoryDeps) {}

  async add(input: NewSessionSetInput): Promise<SessionSet> {
    const plannedLoad =
      input.plannedLoad !== undefined && input.plannedLoad !== null
        ? validateAndNormalizeLoad(input.plannedLoad)
        : null;
    const plannedReps =
      input.plannedReps !== undefined && input.plannedReps !== null
        ? validateReps(input.plannedReps)
        : null;
    const plannedSource: PlannedSource = input.plannedSource ?? 'NONE';
    const notes = normalizeOptionalNotes(input.notes, 250);
    const id = resolveId(input.id);

    return this.deps.atomic(async (tx) => {
      const parent = await getSessionStatusBySessionExercise(tx, input.sessionExerciseId);
      if (parent.status === 'COMPLETED') {
        throw createAppError('ERR-INT-002');
      }

      const setNumber = await assertNextOrder(
        tx,
        'SELECT MAX(set_number) AS max_order FROM session_sets WHERE session_exercise_id = ? AND deleted_at IS NULL;',
        input.sessionExerciseId,
      );
      const now = this.deps.clock();

      // Uma nova série nasce sempre PENDING e com executed_* nulos (planejado ≠ executado).
      await tx.run(
        `INSERT INTO session_sets (
          id, session_exercise_id, set_number, planned_load, planned_reps, planned_source,
          executed_load, executed_reps, load_unit, source_template_set_id,
          completion_status, completed_at, notes, created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, 'PENDING', NULL, ?, ?, ?, NULL);`,
        [
          id,
          input.sessionExerciseId,
          setNumber,
          plannedLoad,
          plannedReps,
          plannedSource,
          input.loadUnit,
          input.sourceTemplateSetId ?? null,
          notes,
          now,
          now,
        ],
      );

      const created = await tx.getFirst<SessionSetRow>(
        `SELECT ${SELECT_COLUMNS} FROM session_sets WHERE id = ?;`,
        [id],
      );
      if (!created) {
        throw createAppError('ERR-INT-001', 'falha ao reler série da sessão');
      }
      return mapRow(created);
    });
  }

  async findById(id: string): Promise<SessionSet | null> {
    const row = await this.deps.executor.getFirst<SessionSetRow>(
      `SELECT ${SELECT_COLUMNS} FROM session_sets WHERE id = ?;`,
      [id],
    );
    return row ? mapRow(row) : null;
  }

  async listBySessionExercise(sessionExerciseId: string): Promise<SessionSet[]> {
    const rows = await this.deps.executor.getAll<SessionSetRow>(
      `SELECT ${SELECT_COLUMNS}
       FROM session_sets
       WHERE session_exercise_id = ? AND deleted_at IS NULL
       ORDER BY set_number ASC, id ASC;`,
      [sessionExerciseId],
    );
    return rows.map(mapRow);
  }

  async listBySession(sessionId: string): Promise<SessionSet[]> {
    const rows = await this.deps.executor.getAll<SessionSetRow>(
      `SELECT ss.id, ss.session_exercise_id, ss.set_number, ss.planned_load, ss.planned_reps,
              ss.planned_source, ss.executed_load, ss.executed_reps, ss.load_unit,
              ss.source_template_set_id, ss.completion_status, ss.completed_at, ss.notes,
              ss.created_at, ss.updated_at, ss.deleted_at
       FROM session_sets ss
       INNER JOIN session_exercises se ON se.id = ss.session_exercise_id
       WHERE se.session_id = ? AND se.deleted_at IS NULL AND ss.deleted_at IS NULL
       ORDER BY se.display_order ASC, ss.set_number ASC, ss.id ASC;`,
      [sessionId],
    );
    return rows.map(mapRow);
  }

  /**
   * Atualiza apenas resultados EXECUTADOS/status/notas — jamais altera `planned_load`,
   * `planned_reps` ou `planned_source`. Bloqueia sessões já `COMPLETED` (ERR-INT-002).
   */
  async updateExecution(id: string, input: SessionSetExecutionInput): Promise<SessionSet> {
    const current = await this.findById(id);
    if (!current || current.deletedAt !== null) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'série da sessão');
    }
    const parent = await getSessionStatusBySessionExercise(
      this.deps.executor,
      current.sessionExerciseId,
    );
    if (parent.status === 'COMPLETED') {
      throw createAppError('ERR-INT-002');
    }

    const executedLoad =
      input.executedLoad !== undefined
        ? input.executedLoad === null
          ? null
          : validateAndNormalizeLoad(input.executedLoad)
        : current.executedLoad;
    const executedReps =
      input.executedReps !== undefined
        ? input.executedReps === null
          ? null
          : validateReps(input.executedReps)
        : current.executedReps;
    const loadUnit = input.loadUnit ?? current.loadUnit;
    const completionStatus = input.completionStatus ?? current.completionStatus;
    const notes =
      input.notes !== undefined ? normalizeOptionalNotes(input.notes, 250) : current.notes;
    const now = this.deps.clock();

    let completedAt: string | null = current.completedAt;
    if (completionStatus === 'COMPLETED') {
      if (executedLoad === null || executedReps === null) {
        throw createAppError(
          'ERR-VAL-INPUT',
          'carga e repetições executadas são obrigatórias para concluir a série',
        );
      }
      completedAt = completedAt ?? now;
    } else {
      completedAt = null;
    }

    await this.deps.executor.run(
      `UPDATE session_sets
       SET executed_load = ?, executed_reps = ?, load_unit = ?,
           completion_status = ?, completed_at = ?, notes = ?, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL;`,
      [executedLoad, executedReps, loadUnit, completionStatus, completedAt, notes, now, id],
    );

    const updated = await this.findById(id);
    if (!updated) {
      throw createAppError('ERR-INT-001', 'falha ao reler série atualizada');
    }
    return updated;
  }

  async reorder(sessionExerciseId: string, orderedIds: readonly string[]): Promise<SessionSet[]> {
    return this.deps.atomic(async (tx) => {
      const parent = await getSessionStatusBySessionExercise(tx, sessionExerciseId);
      if (parent.status === 'COMPLETED') {
        throw createAppError('ERR-INT-002');
      }

      const currentRows = await tx.getAll<{ id: string }>(
        `SELECT id FROM session_sets
         WHERE session_exercise_id = ? AND deleted_at IS NULL
         ORDER BY set_number ASC, id ASC;`,
        [sessionExerciseId],
      );
      validateOrderedIdsMatch(
        currentRows.map((row) => row.id),
        orderedIds,
      );

      const now = this.deps.clock();
      await reorderWithTempShift(tx, 'session_sets', 'set_number', orderedIds, now);

      const updatedRows = await tx.getAll<SessionSetRow>(
        `SELECT ${SELECT_COLUMNS}
         FROM session_sets
         WHERE session_exercise_id = ? AND deleted_at IS NULL
         ORDER BY set_number ASC, id ASC;`,
        [sessionExerciseId],
      );
      return updatedRows.map(mapRow);
    });
  }

  async softDelete(id: string): Promise<void> {
    await this.deps.atomic(async (tx) => {
      const current = await tx.getFirst<SessionSetRow>(
        `SELECT ${SELECT_COLUMNS} FROM session_sets WHERE id = ? AND deleted_at IS NULL;`,
        [id],
      );
      if (!current) {
        throw createAppError('ERR-DOM-NOT-FOUND', 'série da sessão');
      }
      const parent = await getSessionStatusBySessionExercise(tx, current.session_exercise_id);
      if (parent.status === 'COMPLETED') {
        throw createAppError('ERR-INT-002');
      }

      const now = this.deps.clock();
      await tx.run('UPDATE session_sets SET deleted_at = ?, updated_at = ? WHERE id = ?;', [
        now,
        now,
        id,
      ]);

      const remaining = await tx.getAll<{ id: string }>(
        `SELECT id FROM session_sets
         WHERE session_exercise_id = ? AND deleted_at IS NULL
         ORDER BY set_number ASC, id ASC;`,
        [current.session_exercise_id],
      );
      await reorderWithTempShift(
        tx,
        'session_sets',
        'set_number',
        remaining.map((row) => row.id),
        now,
      );
    });
  }

  async completePendingSets(sessionId: string, completedAt: string): Promise<number> {
    await assertSessionMutable(this.deps.executor, sessionId);
    const pendingRows = await this.deps.executor.getAll<SessionSetRow>(
      `SELECT ss.id, ss.session_exercise_id, ss.set_number, ss.planned_load, ss.planned_reps,
              ss.planned_source, ss.executed_load, ss.executed_reps, ss.load_unit,
              ss.source_template_set_id, ss.completion_status, ss.completed_at, ss.notes,
              ss.created_at, ss.updated_at, ss.deleted_at
       FROM session_sets ss
       INNER JOIN session_exercises se ON se.id = ss.session_exercise_id
       WHERE se.session_id = ? AND se.deleted_at IS NULL
         AND ss.deleted_at IS NULL AND ss.completion_status = 'PENDING';`,
      [sessionId],
    );

    let updatedCount = 0;
    for (const row of pendingRows) {
      const executedLoad = row.executed_load ?? row.planned_load;
      const executedReps = row.executed_reps ?? row.planned_reps;
      if (executedLoad === null || executedReps === null) {
        throw createAppError(
          'ERR-VAL-INPUT',
          `série ${row.set_number} sem valores planejados ou executados`,
        );
      }
      await this.deps.executor.run(
        `UPDATE session_sets
         SET executed_load = ?, executed_reps = ?, completion_status = 'COMPLETED',
             completed_at = ?, updated_at = ?
         WHERE id = ?;`,
        [executedLoad, executedReps, completedAt, completedAt, row.id],
      );
      updatedCount += 1;
    }
    return updatedCount;
  }

  async skipPendingSets(sessionId: string): Promise<number> {
    await assertSessionMutable(this.deps.executor, sessionId);
    const now = this.deps.clock();
    const result = await this.deps.executor.run(
      `UPDATE session_sets
       SET completion_status = 'SKIPPED', completed_at = NULL, updated_at = ?
       WHERE completion_status = 'PENDING' AND deleted_at IS NULL
         AND session_exercise_id IN (
           SELECT id FROM session_exercises WHERE session_id = ? AND deleted_at IS NULL
         );`,
      [now, sessionId],
    );
    return result.changes;
  }

  /** Retificação explícita (TX-07): altera somente `executed_load`/`executed_reps`, nunca `planned_*`. */
  async rectifyExecution(
    id: string,
    input: SessionSetRectificationInput,
    options: HistoricalRectificationOptions,
  ): Promise<SessionSet> {
    assertHistoricalRectificationConfirmation(options);
    const current = await this.findById(id);
    if (!current || current.deletedAt !== null) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'série da sessão');
    }
    const executedLoad = validateAndNormalizeLoad(input.executedLoad);
    const executedReps = validateReps(input.executedReps);
    const now = this.deps.clock();

    await this.deps.executor.run(
      `UPDATE session_sets
       SET executed_load = ?, executed_reps = ?, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL;`,
      [executedLoad, executedReps, now, id],
    );
    const updated = await this.findById(id);
    if (!updated) {
      throw createAppError('ERR-INT-001', 'falha ao reler série retificada');
    }
    return updated;
  }

  async listAllRecords(): Promise<SessionSet[]> {
    const rows = await this.deps.executor.getAll<SessionSetRow>(
      `SELECT ${SELECT_COLUMNS} FROM session_sets ORDER BY id ASC;`,
    );
    return rows.map(mapRow);
  }

  async insertRecord(record: SessionSet): Promise<void> {
    await this.deps.executor.run(
      `INSERT INTO session_sets (
        id, session_exercise_id, set_number, planned_load, planned_reps, planned_source,
        executed_load, executed_reps, load_unit, source_template_set_id,
        completion_status, completed_at, notes, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        record.id,
        record.sessionExerciseId,
        record.setNumber,
        record.plannedLoad,
        record.plannedReps,
        record.plannedSource,
        record.executedLoad,
        record.executedReps,
        record.loadUnit,
        record.sourceTemplateSetId,
        record.completionStatus,
        record.completedAt,
        record.notes,
        record.createdAt,
        record.updatedAt,
        record.deletedAt,
      ],
    );
  }
}
