import { createAppError } from '@/domain';
import type {
  LoadModality,
  LoadUnit,
  NewWorkoutTemplateInput,
  StructuralChangeOptions,
  TemplateSetLatestReference,
  WorkoutTemplate,
  WorkoutTemplateDetailsInput,
  WorkoutTemplateExercise,
  WorkoutTemplateExerciseWithSets,
  WorkoutTemplateRepository,
  WorkoutTemplateSearchFilter,
  WorkoutTemplateSet,
  WorkoutTemplateSetWithReference,
  WorkoutTemplateStatus,
  WorkoutTemplateWithStructure,
} from '@/domain';
import { collapseWhitespace, normalizeSearchText } from '@/utils';

import type { RepositoryDeps } from './helpers';
import {
  assertStructuralConfirmation,
  normalizeOptionalNotes,
  normalizeRequiredText,
  resolveId,
} from './helpers';

interface WorkoutTemplateRow {
  readonly id: string;
  readonly title: string;
  readonly structural_version: number;
  readonly status: WorkoutTemplateStatus;
  readonly created_from_session_id: string | null;
  readonly notes: string | null;
  readonly created_at: string;
  readonly updated_at: string;
  readonly archived_at: string | null;
  readonly deleted_at: string | null;
}

interface TemplateExerciseJoinRow {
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

interface TemplateSetJoinRow {
  readonly id: string;
  readonly template_exercise_id: string;
  readonly set_order: number;
  readonly initial_load: number;
  readonly initial_reps: number;
  readonly load_unit: LoadUnit;
  readonly created_at: string;
  readonly updated_at: string;
  readonly deleted_at: string | null;
  readonly ref_template_set_id: string | null;
  readonly ref_latest_load: number | null;
  readonly ref_latest_reps: number | null;
  readonly ref_load_unit: LoadUnit | null;
  readonly ref_execution_date: string | null;
  readonly ref_executed_at: string | null;
  readonly ref_source_session_id: string | null;
  readonly ref_source_session_set_id: string | null;
  readonly ref_updated_at: string | null;
}

function mapTemplateRow(row: WorkoutTemplateRow): WorkoutTemplate {
  return {
    id: row.id,
    title: row.title,
    structuralVersion: row.structural_version,
    status: row.status,
    createdFromSessionId: row.created_from_session_id,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    archivedAt: row.archived_at,
    deletedAt: row.deleted_at,
  };
}

function mapTemplateExerciseRow(row: TemplateExerciseJoinRow): WorkoutTemplateExercise {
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

function mapTemplateSetWithRef(row: TemplateSetJoinRow): WorkoutTemplateSetWithReference {
  const set: WorkoutTemplateSet = {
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

  let latestReference: TemplateSetLatestReference | null = null;
  if (
    row.ref_template_set_id !== null &&
    row.ref_latest_load !== null &&
    row.ref_latest_reps !== null &&
    row.ref_load_unit !== null &&
    row.ref_execution_date !== null &&
    row.ref_executed_at !== null &&
    row.ref_source_session_id !== null &&
    row.ref_source_session_set_id !== null &&
    row.ref_updated_at !== null
  ) {
    latestReference = {
      templateSetId: row.ref_template_set_id,
      latestLoad: row.ref_latest_load,
      latestReps: row.ref_latest_reps,
      loadUnit: row.ref_load_unit,
      executionDate: row.ref_execution_date,
      executedAt: row.ref_executed_at,
      sourceSessionId: row.ref_source_session_id,
      sourceSessionSetId: row.ref_source_session_set_id,
      updatedAt: row.ref_updated_at,
    };
  }

  return { set, latestReference };
}

const SELECT_COLUMNS = `
  id, title, structural_version, status, created_from_session_id,
  notes, created_at, updated_at, archived_at, deleted_at
`;

export class SqliteWorkoutTemplateRepository implements WorkoutTemplateRepository {
  constructor(private readonly deps: RepositoryDeps) {}

  async create(input: NewWorkoutTemplateInput): Promise<WorkoutTemplate> {
    const status = input.status ?? 'DRAFT';
    const title =
      status === 'DRAFT'
        ? (() => {
            const cleaned = collapseWhitespace(input.title);
            if (cleaned.length > 100) {
              throw createAppError('ERR-VAL-006', 'título');
            }
            return cleaned;
          })()
        : normalizeRequiredText(input.title, 2, 100, 'ERR-VAL-001', 'título');
    const notes = normalizeOptionalNotes(input.notes, 500);
    const now = this.deps.clock();
    const id = resolveId(input.id);

    await this.deps.executor.run(
      `INSERT INTO workout_templates (
        id, title, structural_version, status, created_from_session_id,
        notes, created_at, updated_at, archived_at, deleted_at
      ) VALUES (?, ?, 1, ?, ?, ?, ?, ?, NULL, NULL);`,
      [id, title, status, input.createdFromSessionId ?? null, notes, now, now],
    );

    const created = await this.findById(id);
    if (!created) {
      throw createAppError('ERR-INT-001', 'falha ao reler modelo criado');
    }
    return created;
  }

  async findById(id: string): Promise<WorkoutTemplate | null> {
    const row = await this.deps.executor.getFirst<WorkoutTemplateRow>(
      `SELECT ${SELECT_COLUMNS} FROM workout_templates WHERE id = ?;`,
      [id],
    );
    return row ? mapTemplateRow(row) : null;
  }

  async findWithStructureById(id: string): Promise<WorkoutTemplateWithStructure | null> {
    const template = await this.findById(id);
    if (!template || template.deletedAt !== null) {
      return null;
    }

    const exerciseRows = await this.deps.executor.getAll<TemplateExerciseJoinRow>(
      `SELECT id, template_id, exercise_id, exercise_name_snapshot, muscle_group_snapshot,
              equipment_snapshot, load_modality_snapshot, default_unit_snapshot,
              display_order, notes, created_at, updated_at, deleted_at
       FROM workout_template_exercises
       WHERE template_id = ? AND deleted_at IS NULL
       ORDER BY display_order ASC, id ASC;`,
      [id],
    );

    const setRows = await this.deps.executor.getAll<TemplateSetJoinRow>(
      `SELECT
         wts.id, wts.template_exercise_id, wts.set_order,
         wts.initial_load, wts.initial_reps, wts.load_unit,
         wts.created_at, wts.updated_at, wts.deleted_at,
         r.template_set_id      AS ref_template_set_id,
         r.latest_load          AS ref_latest_load,
         r.latest_reps          AS ref_latest_reps,
         r.load_unit            AS ref_load_unit,
         r.execution_date       AS ref_execution_date,
         r.executed_at          AS ref_executed_at,
         r.source_session_id    AS ref_source_session_id,
         r.source_session_set_id AS ref_source_session_set_id,
         r.updated_at           AS ref_updated_at
       FROM workout_template_sets wts
       INNER JOIN workout_template_exercises wte ON wte.id = wts.template_exercise_id
       LEFT JOIN template_set_latest_references r ON r.template_set_id = wts.id
       WHERE wte.template_id = ? AND wte.deleted_at IS NULL AND wts.deleted_at IS NULL
       ORDER BY wte.display_order ASC, wts.set_order ASC, wts.id ASC;`,
      [id],
    );

    const setsByExercise = new Map<string, WorkoutTemplateSetWithReference[]>();
    for (const row of setRows) {
      const bucket = setsByExercise.get(row.template_exercise_id) ?? [];
      bucket.push(mapTemplateSetWithRef(row));
      setsByExercise.set(row.template_exercise_id, bucket);
    }

    const exercises: WorkoutTemplateExerciseWithSets[] = exerciseRows.map((row) => ({
      exercise: mapTemplateExerciseRow(row),
      sets: setsByExercise.get(row.id) ?? [],
    }));

    return { template, exercises };
  }

  async search(filter: WorkoutTemplateSearchFilter = {}): Promise<WorkoutTemplate[]> {
    const conditions: string[] = ['wt.deleted_at IS NULL'];
    const params: string[] = [];

    if (filter.status && filter.status !== 'ALL') {
      conditions.push('wt.status = ?');
      params.push(filter.status);
    } else if (!filter.status) {
      conditions.push("wt.status != 'ARCHIVED'");
    }

    const rows = await this.deps.executor.getAll<WorkoutTemplateRow>(
      `SELECT ${SELECT_COLUMNS}
       FROM workout_templates wt
       WHERE ${conditions.join(' AND ')}
       ORDER BY wt.updated_at DESC, wt.id ASC;`,
      params,
    );

    const query = filter.query ? normalizeSearchText(filter.query) : '';
    if (query.length === 0) {
      return rows.map(mapTemplateRow);
    }

    const matchedIds = new Set<string>();
    const exerciseRows = await this.deps.executor.getAll<{
      template_id: string;
      exercise_name_snapshot: string;
    }>(
      `SELECT template_id, exercise_name_snapshot
       FROM workout_template_exercises
       WHERE deleted_at IS NULL;`,
    );
    for (const ex of exerciseRows) {
      if (normalizeSearchText(ex.exercise_name_snapshot).includes(query)) {
        matchedIds.add(ex.template_id);
      }
    }

    return rows
      .filter((row) => normalizeSearchText(row.title).includes(query) || matchedIds.has(row.id))
      .map(mapTemplateRow);
  }

  async updateDetails(id: string, input: WorkoutTemplateDetailsInput): Promise<WorkoutTemplate> {
    const current = await this.findById(id);
    if (!current || current.deletedAt !== null) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'modelo de treino');
    }
    const title =
      input.title !== undefined
        ? current.status === 'DRAFT'
          ? (() => {
              const cleaned = collapseWhitespace(input.title);
              if (cleaned.length > 100) {
                throw createAppError('ERR-VAL-006', 'título');
              }
              return cleaned;
            })()
          : normalizeRequiredText(input.title, 2, 100, 'ERR-VAL-001', 'título')
        : current.title;
    const notes =
      input.notes !== undefined ? normalizeOptionalNotes(input.notes, 500) : current.notes;
    const now = this.deps.clock();

    await this.deps.executor.run(
      `UPDATE workout_templates
       SET title = ?, notes = ?, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL;`,
      [title, notes, now, id],
    );

    const updated = await this.findById(id);
    if (!updated) {
      throw createAppError('ERR-INT-001', 'falha ao reler modelo atualizado');
    }
    return updated;
  }

  async activate(id: string): Promise<WorkoutTemplate> {
    const structure = await this.findWithStructureById(id);
    if (!structure) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'modelo de treino');
    }
    if (collapseWhitespace(structure.template.title).length < 2) {
      throw createAppError('ERR-VAL-001');
    }
    if (structure.exercises.length === 0) {
      throw createAppError('ERR-VAL-005', 'adicione ao menos 1 exercício');
    }
    for (const entry of structure.exercises) {
      if (entry.sets.length === 0) {
        throw createAppError(
          'ERR-VAL-005',
          `exercício sem séries: ${entry.exercise.exerciseNameSnapshot}`,
        );
      }
    }

    const now = this.deps.clock();
    await this.deps.executor.run(
      `UPDATE workout_templates
       SET status = 'ACTIVE', archived_at = NULL, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL;`,
      [now, id],
    );
    const updated = await this.findById(id);
    if (!updated) {
      throw createAppError('ERR-INT-001', 'falha ao reler modelo ativado');
    }
    return updated;
  }

  async incrementStructuralVersion(
    id: string,
    options: StructuralChangeOptions,
  ): Promise<WorkoutTemplate> {
    assertStructuralConfirmation(options);
    const current = await this.findById(id);
    if (!current || current.deletedAt !== null) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'modelo de treino');
    }
    const now = this.deps.clock();
    await this.deps.executor.run(
      `UPDATE workout_templates
       SET structural_version = structural_version + 1, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL;`,
      [now, id],
    );
    const updated = await this.findById(id);
    if (!updated) {
      throw createAppError('ERR-INT-001', 'falha ao reler modelo versionado');
    }
    return updated;
  }

  async archive(id: string): Promise<WorkoutTemplate> {
    const current = await this.findById(id);
    if (!current || current.deletedAt !== null) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'modelo de treino');
    }
    const now = this.deps.clock();
    await this.deps.executor.run(
      `UPDATE workout_templates
       SET status = 'ARCHIVED', archived_at = ?, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL;`,
      [now, now, id],
    );
    const updated = await this.findById(id);
    if (!updated) {
      throw createAppError('ERR-INT-001', 'falha ao reler modelo arquivado');
    }
    return updated;
  }

  async unarchive(id: string): Promise<WorkoutTemplate> {
    const current = await this.findById(id);
    if (!current || current.deletedAt !== null) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'modelo de treino');
    }
    const now = this.deps.clock();
    await this.deps.executor.run(
      `UPDATE workout_templates
       SET status = 'ACTIVE', archived_at = NULL, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL;`,
      [now, id],
    );
    const updated = await this.findById(id);
    if (!updated) {
      throw createAppError('ERR-INT-001', 'falha ao reler modelo desarquivado');
    }
    return updated;
  }

  async softDeleteDraft(id: string): Promise<void> {
    const current = await this.findById(id);
    if (!current || current.deletedAt !== null) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'modelo de treino');
    }
    if (current.status !== 'DRAFT') {
      throw createAppError('ERR-DOM-INVALID-STATE', 'apenas rascunhos podem ser descartados');
    }
    const now = this.deps.clock();
    await this.deps.executor.run(
      'UPDATE workout_templates SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL;',
      [now, now, id],
    );
  }

  async listAllRecords(): Promise<WorkoutTemplate[]> {
    const rows = await this.deps.executor.getAll<WorkoutTemplateRow>(
      `SELECT ${SELECT_COLUMNS} FROM workout_templates ORDER BY id ASC;`,
    );
    return rows.map(mapTemplateRow);
  }

  async insertRecord(record: WorkoutTemplate): Promise<void> {
    await this.deps.executor.run(
      `INSERT INTO workout_templates (
        id, title, structural_version, status, created_from_session_id,
        notes, created_at, updated_at, archived_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        record.id,
        record.title,
        record.structuralVersion,
        record.status,
        record.createdFromSessionId,
        record.notes,
        record.createdAt,
        record.updatedAt,
        record.archivedAt,
        record.deletedAt,
      ],
    );
  }
}
