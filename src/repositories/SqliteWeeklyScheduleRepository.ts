import { createAppError } from '@/domain';
import type {
  NewWeeklyScheduleInput,
  ScheduleEntryType,
  WeeklySchedule,
  WeeklyScheduleRepository,
  WeeklyScheduleUpdateInput,
} from '@/domain';

import type { RepositoryDeps } from './helpers';
import { normalizeOptionalNotes, resolveId } from './helpers';

interface WeeklyScheduleRow {
  readonly id: string;
  readonly day_of_week: number;
  readonly entry_type: ScheduleEntryType;
  readonly template_id: string | null;
  readonly display_order: number;
  readonly is_active: number;
  readonly notes: string | null;
  readonly created_at: string;
  readonly updated_at: string;
  readonly deleted_at: string | null;
}

function mapRow(row: WeeklyScheduleRow): WeeklySchedule {
  return {
    id: row.id,
    dayOfWeek: row.day_of_week,
    entryType: row.entry_type,
    templateId: row.template_id,
    displayOrder: row.display_order,
    isActive: row.is_active === 1,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

const SELECT_COLUMNS = `
  id, day_of_week, entry_type, template_id, display_order, is_active,
  notes, created_at, updated_at, deleted_at
`;

export class SqliteWeeklyScheduleRepository implements WeeklyScheduleRepository {
  constructor(private readonly deps: RepositoryDeps) {}

  async create(input: NewWeeklyScheduleInput): Promise<WeeklySchedule> {
    if (!Number.isInteger(input.dayOfWeek) || input.dayOfWeek < 0 || input.dayOfWeek > 6) {
      throw createAppError('ERR-VAL-INPUT', 'dia da semana deve estar entre 0 e 6');
    }
    const templateId = input.templateId ?? null;
    if (input.entryType === 'WORKOUT' && templateId === null) {
      throw createAppError('ERR-VAL-INPUT', 'modelo obrigatório para treino programado');
    }
    if (input.entryType === 'REST' && templateId !== null) {
      throw createAppError('ERR-VAL-INPUT', 'descanso não deve referenciar modelo');
    }
    const displayOrder = input.displayOrder ?? 1;
    if (!Number.isInteger(displayOrder) || displayOrder < 1) {
      throw createAppError('ERR-VAL-INPUT', 'ordem de exibição deve ser inteiro positivo');
    }
    const notes = normalizeOptionalNotes(input.notes, 250);
    const now = this.deps.clock();
    const id = resolveId(input.id);

    await this.deps.executor.run(
      `INSERT INTO weekly_schedules (
        id, day_of_week, entry_type, template_id, display_order, is_active,
        notes, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, NULL);`,
      [id, input.dayOfWeek, input.entryType, templateId, displayOrder, notes, now, now],
    );

    const created = await this.findById(id);
    if (!created) {
      throw createAppError('ERR-INT-001', 'falha ao reler agenda semanal criada');
    }
    return created;
  }

  async findById(id: string): Promise<WeeklySchedule | null> {
    const row = await this.deps.executor.getFirst<WeeklyScheduleRow>(
      `SELECT ${SELECT_COLUMNS} FROM weekly_schedules WHERE id = ?;`,
      [id],
    );
    return row ? mapRow(row) : null;
  }

  async update(id: string, input: WeeklyScheduleUpdateInput): Promise<WeeklySchedule> {
    const current = await this.findById(id);
    if (!current || current.deletedAt !== null) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'regra de agenda semanal');
    }
    const isActive = input.isActive !== undefined ? input.isActive : current.isActive;
    const displayOrder = input.displayOrder ?? current.displayOrder;
    if (!Number.isInteger(displayOrder) || displayOrder < 1) {
      throw createAppError('ERR-VAL-INPUT', 'ordem de exibição deve ser inteiro positivo');
    }
    const notes =
      input.notes !== undefined ? normalizeOptionalNotes(input.notes, 250) : current.notes;
    const now = this.deps.clock();

    await this.deps.executor.run(
      `UPDATE weekly_schedules
       SET is_active = ?, display_order = ?, notes = ?, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL;`,
      [isActive ? 1 : 0, displayOrder, notes, now, id],
    );

    const updated = await this.findById(id);
    if (!updated) {
      throw createAppError('ERR-INT-001', 'falha ao reler agenda semanal atualizada');
    }
    return updated;
  }

  async listByDay(dayOfWeek: number, onlyActive = true): Promise<WeeklySchedule[]> {
    const sql = onlyActive
      ? `SELECT ${SELECT_COLUMNS}
         FROM weekly_schedules
         WHERE day_of_week = ? AND is_active = 1 AND deleted_at IS NULL
         ORDER BY display_order ASC, id ASC;`
      : `SELECT ${SELECT_COLUMNS}
         FROM weekly_schedules
         WHERE day_of_week = ? AND deleted_at IS NULL
         ORDER BY display_order ASC, id ASC;`;
    const rows = await this.deps.executor.getAll<WeeklyScheduleRow>(sql, [dayOfWeek]);
    return rows.map(mapRow);
  }

  async listActive(): Promise<WeeklySchedule[]> {
    const rows = await this.deps.executor.getAll<WeeklyScheduleRow>(
      `SELECT ${SELECT_COLUMNS}
       FROM weekly_schedules
       WHERE is_active = 1 AND deleted_at IS NULL
       ORDER BY day_of_week ASC, display_order ASC, id ASC;`,
    );
    return rows.map(mapRow);
  }

  async deactivateByTemplate(templateId: string): Promise<number> {
    const now = this.deps.clock();
    const result = await this.deps.executor.run(
      `UPDATE weekly_schedules
       SET is_active = 0, updated_at = ?
       WHERE template_id = ? AND is_active = 1 AND deleted_at IS NULL;`,
      [now, templateId],
    );
    return result.changes;
  }

  async softDelete(id: string): Promise<void> {
    const current = await this.findById(id);
    if (!current || current.deletedAt !== null) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'regra de agenda semanal');
    }
    const now = this.deps.clock();
    await this.deps.executor.run(
      'UPDATE weekly_schedules SET deleted_at = ?, updated_at = ? WHERE id = ?;',
      [now, now, id],
    );
  }

  async listAllRecords(): Promise<WeeklySchedule[]> {
    const rows = await this.deps.executor.getAll<WeeklyScheduleRow>(
      `SELECT ${SELECT_COLUMNS} FROM weekly_schedules ORDER BY id ASC;`,
    );
    return rows.map(mapRow);
  }

  async insertRecord(record: WeeklySchedule): Promise<void> {
    await this.deps.executor.run(
      `INSERT INTO weekly_schedules (
        id, day_of_week, entry_type, template_id, display_order, is_active,
        notes, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        record.id,
        record.dayOfWeek,
        record.entryType,
        record.templateId,
        record.displayOrder,
        record.isActive ? 1 : 0,
        record.notes,
        record.createdAt,
        record.updatedAt,
        record.deletedAt,
      ],
    );
  }
}
