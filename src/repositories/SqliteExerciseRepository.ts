import { createAppError } from '@/domain';
import type {
  Exercise,
  ExerciseRepository,
  ExerciseSearchFilter,
  ExerciseStatus,
  ExerciseUpdateInput,
  LoadModality,
  LoadUnit,
  NewExerciseInput,
} from '@/domain';
import { collapseWhitespace, normalizeSearchText } from '@/utils';

import type { RepositoryDeps } from './helpers';
import { normalizeOptionalNotes, normalizeRequiredText, resolveId } from './helpers';

interface ExerciseRow {
  readonly id: string;
  readonly name: string;
  readonly normalized_name: string;
  readonly muscle_group: string;
  readonly equipment: string;
  readonly load_modality: LoadModality;
  readonly default_load_unit: LoadUnit;
  readonly status: ExerciseStatus;
  readonly notes: string | null;
  readonly created_at: string;
  readonly updated_at: string;
  readonly archived_at: string | null;
  readonly deleted_at: string | null;
}

function mapExerciseRow(row: ExerciseRow): Exercise {
  return {
    id: row.id,
    name: row.name,
    normalizedName: row.normalized_name,
    muscleGroup: row.muscle_group,
    equipment: row.equipment,
    loadModality: row.load_modality,
    defaultLoadUnit: row.default_load_unit,
    status: row.status,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    archivedAt: row.archived_at,
    deletedAt: row.deleted_at,
  };
}

const SELECT_COLUMNS = `
  id, name, normalized_name, muscle_group, equipment, load_modality,
  default_load_unit, status, notes, created_at, updated_at, archived_at, deleted_at
`;

export class SqliteExerciseRepository implements ExerciseRepository {
  constructor(private readonly deps: RepositoryDeps) {}

  async create(input: NewExerciseInput): Promise<Exercise> {
    const name = normalizeRequiredText(input.name, 2, 80, 'ERR-VAL-002', 'nome');
    const normalizedName = normalizeSearchText(name);
    const muscleGroup = normalizeRequiredText(
      input.muscleGroup,
      2,
      50,
      'ERR-VAL-INPUT',
      'grupo muscular',
    );
    const equipment = normalizeRequiredText(input.equipment, 2, 50, 'ERR-VAL-INPUT', 'equipamento');
    const notes = normalizeOptionalNotes(input.notes, 500);
    const now = this.deps.clock();
    const id = resolveId(input.id);
    const defaultLoadUnit: LoadUnit = input.defaultLoadUnit ?? 'kg';

    await this.deps.executor.run(
      `INSERT INTO exercises (
        id, name, normalized_name, muscle_group, equipment, load_modality,
        default_load_unit, status, notes, created_at, updated_at, archived_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?, ?, NULL, NULL);`,
      [
        id,
        name,
        normalizedName,
        muscleGroup,
        equipment,
        input.loadModality,
        defaultLoadUnit,
        notes,
        now,
        now,
      ],
    );

    const created = await this.findById(id);
    if (!created) {
      throw createAppError('ERR-INT-001', 'falha ao reler exercício criado');
    }
    return created;
  }

  async update(id: string, input: ExerciseUpdateInput): Promise<Exercise> {
    const current = await this.findById(id);
    if (!current || current.deletedAt !== null) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'exercício');
    }
    const name =
      input.name !== undefined
        ? normalizeRequiredText(input.name, 2, 80, 'ERR-VAL-002', 'nome')
        : current.name;
    const normalizedName = normalizeSearchText(name);
    const muscleGroup =
      input.muscleGroup !== undefined
        ? normalizeRequiredText(input.muscleGroup, 2, 50, 'ERR-VAL-INPUT', 'grupo muscular')
        : current.muscleGroup;
    const equipment =
      input.equipment !== undefined
        ? normalizeRequiredText(input.equipment, 2, 50, 'ERR-VAL-INPUT', 'equipamento')
        : current.equipment;
    const loadModality = input.loadModality ?? current.loadModality;
    const defaultLoadUnit = input.defaultLoadUnit ?? current.defaultLoadUnit;
    const notes =
      input.notes !== undefined ? normalizeOptionalNotes(input.notes, 500) : current.notes;
    const now = this.deps.clock();

    await this.deps.executor.run(
      `UPDATE exercises
       SET name = ?, normalized_name = ?, muscle_group = ?, equipment = ?,
           load_modality = ?, default_load_unit = ?, notes = ?, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL;`,
      [name, normalizedName, muscleGroup, equipment, loadModality, defaultLoadUnit, notes, now, id],
    );

    const updated = await this.findById(id);
    if (!updated) {
      throw createAppError('ERR-INT-001', 'falha ao reler exercício atualizado');
    }
    return updated;
  }

  async findById(id: string): Promise<Exercise | null> {
    const row = await this.deps.executor.getFirst<ExerciseRow>(
      `SELECT ${SELECT_COLUMNS} FROM exercises WHERE id = ?;`,
      [id],
    );
    return row ? mapExerciseRow(row) : null;
  }

  async findActiveByName(name: string): Promise<Exercise | null> {
    const normalized = normalizeSearchText(name);
    const row = await this.deps.executor.getFirst<ExerciseRow>(
      `SELECT ${SELECT_COLUMNS}
       FROM exercises
       WHERE normalized_name = ? AND status = 'ACTIVE' AND deleted_at IS NULL;`,
      [normalized],
    );
    return row ? mapExerciseRow(row) : null;
  }

  async search(filter: ExerciseSearchFilter = {}): Promise<Exercise[]> {
    const conditions: string[] = ['deleted_at IS NULL'];
    const params: string[] = [];

    if (filter.status && filter.status !== 'ALL') {
      conditions.push('status = ?');
      params.push(filter.status);
    } else if (!filter.status) {
      conditions.push("status = 'ACTIVE'");
    }

    if (filter.query && filter.query.trim().length > 0) {
      const normalized = normalizeSearchText(filter.query);
      conditions.push('normalized_name LIKE ?');
      params.push(`%${normalized}%`);
    }

    if (filter.muscleGroup && filter.muscleGroup.trim().length > 0) {
      conditions.push('lower(muscle_group) = lower(?)');
      params.push(collapseWhitespace(filter.muscleGroup));
    }

    if (filter.equipment && filter.equipment.trim().length > 0) {
      conditions.push('lower(equipment) = lower(?)');
      params.push(collapseWhitespace(filter.equipment));
    }

    const rows = await this.deps.executor.getAll<ExerciseRow>(
      `SELECT ${SELECT_COLUMNS}
       FROM exercises
       WHERE ${conditions.join(' AND ')}
       ORDER BY normalized_name ASC, id ASC;`,
      params,
    );
    return rows.map(mapExerciseRow);
  }

  async archive(id: string): Promise<Exercise> {
    const current = await this.findById(id);
    if (!current || current.deletedAt !== null) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'exercício');
    }
    const now = this.deps.clock();
    await this.deps.executor.run(
      `UPDATE exercises
       SET status = 'ARCHIVED', archived_at = ?, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL;`,
      [now, now, id],
    );
    const updated = await this.findById(id);
    if (!updated) {
      throw createAppError('ERR-INT-001', 'falha ao reler exercício arquivado');
    }
    return updated;
  }

  async unarchive(id: string): Promise<Exercise> {
    const current = await this.findById(id);
    if (!current || current.deletedAt !== null) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'exercício');
    }
    const conflict = await this.deps.executor.getFirst<{ id: string }>(
      `SELECT id FROM exercises
       WHERE normalized_name = ? AND status = 'ACTIVE' AND deleted_at IS NULL AND id != ?;`,
      [current.normalizedName, id],
    );
    if (conflict) {
      throw createAppError('ERR-DOM-002');
    }
    const now = this.deps.clock();
    await this.deps.executor.run(
      `UPDATE exercises
       SET status = 'ACTIVE', archived_at = NULL, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL;`,
      [now, id],
    );
    const updated = await this.findById(id);
    if (!updated) {
      throw createAppError('ERR-INT-001', 'falha ao reler exercício reativado');
    }
    return updated;
  }

  async softDelete(id: string): Promise<void> {
    const current = await this.findById(id);
    if (!current || current.deletedAt !== null) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'exercício');
    }
    const now = this.deps.clock();
    await this.deps.executor.run(
      'UPDATE exercises SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL;',
      [now, now, id],
    );
  }

  async listAllRecords(): Promise<Exercise[]> {
    const rows = await this.deps.executor.getAll<ExerciseRow>(
      `SELECT ${SELECT_COLUMNS} FROM exercises ORDER BY id ASC;`,
    );
    return rows.map(mapExerciseRow);
  }

  async insertRecord(record: Exercise): Promise<void> {
    await this.deps.executor.run(
      `INSERT INTO exercises (
        id, name, normalized_name, muscle_group, equipment, load_modality,
        default_load_unit, status, notes, created_at, updated_at, archived_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        record.id,
        record.name,
        record.normalizedName,
        record.muscleGroup,
        record.equipment,
        record.loadModality,
        record.defaultLoadUnit,
        record.status,
        record.notes,
        record.createdAt,
        record.updatedAt,
        record.archivedAt,
        record.deletedAt,
      ],
    );
  }
}
