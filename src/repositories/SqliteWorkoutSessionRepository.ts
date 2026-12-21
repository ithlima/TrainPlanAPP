import { createAppError } from '@/domain';
import type {
  HistoricalRectificationOptions,
  LoadModality,
  LoadUnit,
  NewWorkoutSessionInput,
  PlannedSource,
  SessionCreationType,
  SessionExercise,
  SessionExerciseWithSets,
  SessionSet,
  SetCompletionStatus,
  WorkoutSession,
  WorkoutSessionInProgressUpdate,
  WorkoutSessionListFilter,
  WorkoutSessionRectificationInput,
  WorkoutSessionRepository,
  WorkoutSessionStatus,
  WorkoutSessionWithDetails,
} from '@/domain';

import type { RepositoryDeps } from './helpers';
import {
  assertHistoricalRectificationConfirmation,
  normalizeOptionalNotes,
  normalizeRequiredText,
  resolveId,
  validateCivilDate,
  validateLocalTime,
} from './helpers';

interface WorkoutSessionRow {
  readonly id: string;
  readonly session_date: string;
  readonly started_at: string;
  readonly local_start_time: string;
  readonly completed_at: string | null;
  readonly timezone_offset_minutes: number;
  readonly status: WorkoutSessionStatus;
  readonly creation_type: SessionCreationType;
  readonly source_template_id: string | null;
  readonly source_template_version: number | null;
  readonly workout_title_snapshot: string;
  readonly notes: string | null;
  readonly created_at: string;
  readonly updated_at: string;
  readonly deleted_at: string | null;
}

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

function mapSessionRow(row: WorkoutSessionRow): WorkoutSession {
  return {
    id: row.id,
    sessionDate: row.session_date,
    startedAt: row.started_at,
    localStartTime: row.local_start_time,
    completedAt: row.completed_at,
    timezoneOffsetMinutes: row.timezone_offset_minutes,
    status: row.status,
    creationType: row.creation_type,
    sourceTemplateId: row.source_template_id,
    sourceTemplateVersion: row.source_template_version,
    workoutTitleSnapshot: row.workout_title_snapshot,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

function mapExerciseRow(row: SessionExerciseRow): SessionExercise {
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

function mapSetRow(row: SessionSetRow): SessionSet {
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
  id, session_date, started_at, local_start_time, completed_at, timezone_offset_minutes,
  status, creation_type, source_template_id, source_template_version,
  workout_title_snapshot, notes, created_at, updated_at, deleted_at
`;

export class SqliteWorkoutSessionRepository implements WorkoutSessionRepository {
  constructor(private readonly deps: RepositoryDeps) {}

  async create(input: NewWorkoutSessionInput): Promise<WorkoutSession> {
    const sessionDate = validateCivilDate(input.sessionDate);
    const localStartTime = validateLocalTime(input.localStartTime);
    const title = normalizeRequiredText(
      input.workoutTitleSnapshot,
      1,
      100,
      'ERR-VAL-INPUT',
      'título da sessão',
    );
    const notes = normalizeOptionalNotes(input.notes, 500);
    const sourceTemplateId =
      input.creationType === 'TEMPLATE_BASED' ? input.sourceTemplateId : null;
    const sourceTemplateVersion =
      input.creationType === 'TEMPLATE_BASED' ? input.sourceTemplateVersion : null;
    const now = this.deps.clock();
    const id = resolveId(input.id);

    await this.deps.executor.run(
      `INSERT INTO workout_sessions (
        id, session_date, started_at, local_start_time, completed_at, timezone_offset_minutes,
        status, creation_type, source_template_id, source_template_version,
        workout_title_snapshot, notes, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, NULL, ?, 'IN_PROGRESS', ?, ?, ?, ?, ?, ?, ?, NULL);`,
      [
        id,
        sessionDate,
        input.startedAt,
        localStartTime,
        Math.trunc(input.timezoneOffsetMinutes),
        input.creationType,
        sourceTemplateId,
        sourceTemplateVersion,
        title,
        notes,
        now,
        now,
      ],
    );

    const created = await this.findById(id);
    if (!created) {
      throw createAppError('ERR-INT-001', 'falha ao reler sessão criada');
    }
    return created;
  }

  async findById(id: string): Promise<WorkoutSession | null> {
    const row = await this.deps.executor.getFirst<WorkoutSessionRow>(
      `SELECT ${SELECT_COLUMNS} FROM workout_sessions WHERE id = ?;`,
      [id],
    );
    return row ? mapSessionRow(row) : null;
  }

  async findWithDetailsById(id: string): Promise<WorkoutSessionWithDetails | null> {
    const session = await this.findById(id);
    if (!session || session.deletedAt !== null) {
      return null;
    }

    const exerciseRows = await this.deps.executor.getAll<SessionExerciseRow>(
      `SELECT id, session_id, exercise_id, source_template_exercise_id, exercise_name_snapshot,
              muscle_group_snapshot, equipment_snapshot, load_modality_snapshot,
              display_order, notes, created_at, updated_at, deleted_at
       FROM session_exercises
       WHERE session_id = ? AND deleted_at IS NULL
       ORDER BY display_order ASC, id ASC;`,
      [id],
    );

    const setRows = await this.deps.executor.getAll<SessionSetRow>(
      `SELECT ss.id, ss.session_exercise_id, ss.set_number, ss.planned_load, ss.planned_reps,
              ss.planned_source, ss.executed_load, ss.executed_reps, ss.load_unit,
              ss.source_template_set_id, ss.completion_status, ss.completed_at, ss.notes,
              ss.created_at, ss.updated_at, ss.deleted_at
       FROM session_sets ss
       INNER JOIN session_exercises se ON se.id = ss.session_exercise_id
       WHERE se.session_id = ? AND se.deleted_at IS NULL AND ss.deleted_at IS NULL
       ORDER BY se.display_order ASC, ss.set_number ASC, ss.id ASC;`,
      [id],
    );

    const setsByExercise = new Map<string, SessionSet[]>();
    for (const row of setRows) {
      const bucket = setsByExercise.get(row.session_exercise_id) ?? [];
      bucket.push(mapSetRow(row));
      setsByExercise.set(row.session_exercise_id, bucket);
    }

    const exercises: SessionExerciseWithSets[] = exerciseRows.map((row) => ({
      exercise: mapExerciseRow(row),
      sets: setsByExercise.get(row.id) ?? [],
    }));

    return { session, exercises };
  }

  async findActiveInProgress(): Promise<WorkoutSession | null> {
    const row = await this.deps.executor.getFirst<WorkoutSessionRow>(
      `SELECT ${SELECT_COLUMNS}
       FROM workout_sessions
       WHERE status = 'IN_PROGRESS' AND deleted_at IS NULL
       LIMIT 1;`,
    );
    return row ? mapSessionRow(row) : null;
  }

  async list(filter: WorkoutSessionListFilter = {}): Promise<WorkoutSession[]> {
    const conditions: string[] = ['deleted_at IS NULL'];
    const params: string[] = [];

    if (filter.fromDate) {
      conditions.push('session_date >= ?');
      params.push(validateCivilDate(filter.fromDate));
    }
    if (filter.toDate) {
      conditions.push('session_date <= ?');
      params.push(validateCivilDate(filter.toDate));
    }
    if (filter.statuses && filter.statuses.length > 0) {
      const placeholders = filter.statuses.map(() => '?').join(', ');
      conditions.push(`status IN (${placeholders})`);
      params.push(...filter.statuses);
    }

    const rows = await this.deps.executor.getAll<WorkoutSessionRow>(
      `SELECT ${SELECT_COLUMNS}
       FROM workout_sessions
       WHERE ${conditions.join(' AND ')}
       ORDER BY session_date DESC, completed_at DESC, started_at DESC, id DESC;`,
      params,
    );
    return rows.map(mapSessionRow);
  }

  async updateInProgress(
    id: string,
    input: WorkoutSessionInProgressUpdate,
  ): Promise<WorkoutSession> {
    const current = await this.findById(id);
    if (!current || current.deletedAt !== null) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'sessão');
    }
    if (current.status === 'COMPLETED') {
      throw createAppError('ERR-INT-002');
    }
    const title =
      input.workoutTitleSnapshot !== undefined
        ? normalizeRequiredText(
            input.workoutTitleSnapshot,
            1,
            100,
            'ERR-VAL-INPUT',
            'título da sessão',
          )
        : current.workoutTitleSnapshot;
    const notes =
      input.notes !== undefined ? normalizeOptionalNotes(input.notes, 500) : current.notes;
    const now = this.deps.clock();

    await this.deps.executor.run(
      `UPDATE workout_sessions
       SET workout_title_snapshot = ?, notes = ?, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL;`,
      [title, notes, now, id],
    );

    const updated = await this.findById(id);
    if (!updated) {
      throw createAppError('ERR-INT-001', 'falha ao reler sessão atualizada');
    }
    return updated;
  }

  async markCompleted(id: string, completedAt: string): Promise<WorkoutSession> {
    const current = await this.findById(id);
    if (!current || current.deletedAt !== null) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'sessão');
    }
    if (current.status === 'COMPLETED') {
      throw createAppError('ERR-DOM-007');
    }
    await this.deps.executor.run(
      `UPDATE workout_sessions
       SET status = 'COMPLETED', completed_at = ?, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL;`,
      [completedAt, completedAt, id],
    );
    const updated = await this.findById(id);
    if (!updated) {
      throw createAppError('ERR-INT-001', 'falha ao reler sessão concluída');
    }
    return updated;
  }

  async markInterrupted(id: string): Promise<WorkoutSession> {
    const current = await this.findById(id);
    if (!current || current.deletedAt !== null) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'sessão');
    }
    if (current.status === 'COMPLETED') {
      throw createAppError('ERR-INT-002');
    }
    const now = this.deps.clock();
    await this.deps.executor.run(
      `UPDATE workout_sessions
       SET status = 'INTERRUPTED', updated_at = ?
       WHERE id = ? AND deleted_at IS NULL;`,
      [now, id],
    );
    const updated = await this.findById(id);
    if (!updated) {
      throw createAppError('ERR-INT-001', 'falha ao reler sessão interrompida');
    }
    return updated;
  }

  async rectifyCompletedSession(
    id: string,
    input: WorkoutSessionRectificationInput,
    options: HistoricalRectificationOptions,
  ): Promise<WorkoutSession> {
    assertHistoricalRectificationConfirmation(options);
    const current = await this.findById(id);
    if (!current || current.deletedAt !== null) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'sessão');
    }
    const sessionDate =
      input.sessionDate !== undefined ? validateCivilDate(input.sessionDate) : current.sessionDate;
    const title =
      input.workoutTitleSnapshot !== undefined
        ? normalizeRequiredText(
            input.workoutTitleSnapshot,
            1,
            100,
            'ERR-VAL-INPUT',
            'título da sessão',
          )
        : current.workoutTitleSnapshot;
    const notes =
      input.notes !== undefined ? normalizeOptionalNotes(input.notes, 500) : current.notes;
    const now = this.deps.clock();

    await this.deps.executor.run(
      `UPDATE workout_sessions
       SET session_date = ?, workout_title_snapshot = ?, notes = ?, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL;`,
      [sessionDate, title, notes, now, id],
    );
    const updated = await this.findById(id);
    if (!updated) {
      throw createAppError('ERR-INT-001', 'falha ao reler sessão retificada');
    }
    return updated;
  }

  async softDelete(id: string, options: HistoricalRectificationOptions): Promise<void> {
    const current = await this.findById(id);
    if (!current || current.deletedAt !== null) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'sessão');
    }
    if (current.status === 'COMPLETED') {
      assertHistoricalRectificationConfirmation(options);
    }
    const now = this.deps.clock();
    await this.deps.executor.run(
      'UPDATE workout_sessions SET deleted_at = ?, updated_at = ? WHERE id = ?;',
      [now, now, id],
    );
  }

  async listAllRecords(): Promise<WorkoutSession[]> {
    const rows = await this.deps.executor.getAll<WorkoutSessionRow>(
      `SELECT ${SELECT_COLUMNS} FROM workout_sessions ORDER BY id ASC;`,
    );
    return rows.map(mapSessionRow);
  }

  async insertRecord(record: WorkoutSession): Promise<void> {
    await this.deps.executor.run(
      `INSERT INTO workout_sessions (
        id, session_date, started_at, local_start_time, completed_at, timezone_offset_minutes,
        status, creation_type, source_template_id, source_template_version,
        workout_title_snapshot, notes, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        record.id,
        record.sessionDate,
        record.startedAt,
        record.localStartTime,
        record.completedAt,
        record.timezoneOffsetMinutes,
        record.status,
        record.creationType,
        record.sourceTemplateId,
        record.sourceTemplateVersion,
        record.workoutTitleSnapshot,
        record.notes,
        record.createdAt,
        record.updatedAt,
        record.deletedAt,
      ],
    );
  }
}
