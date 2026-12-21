import { createAppError } from '@/domain';
import type {
  CalendarDayOverride,
  CalendarDayOverrideRepository,
  CalendarOverrideType,
  NewCalendarDayOverrideInput,
} from '@/domain';

import type { RepositoryDeps } from './helpers';
import { normalizeOptionalNotes, resolveId, validateCivilDate } from './helpers';

interface CalendarDayOverrideRow {
  readonly id: string;
  readonly calendar_date: string;
  readonly override_type: CalendarOverrideType;
  readonly template_id: string | null;
  readonly display_order: number;
  readonly notes: string | null;
  readonly created_at: string;
  readonly updated_at: string;
  readonly deleted_at: string | null;
}

function mapRow(row: CalendarDayOverrideRow): CalendarDayOverride {
  return {
    id: row.id,
    calendarDate: row.calendar_date,
    overrideType: row.override_type,
    templateId: row.template_id,
    displayOrder: row.display_order,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

const SELECT_COLUMNS = `
  id, calendar_date, override_type, template_id, display_order,
  notes, created_at, updated_at, deleted_at
`;

export class SqliteCalendarDayOverrideRepository implements CalendarDayOverrideRepository {
  constructor(private readonly deps: RepositoryDeps) {}

  async create(input: NewCalendarDayOverrideInput): Promise<CalendarDayOverride> {
    const calendarDate = validateCivilDate(input.calendarDate);
    const templateId = input.templateId ?? null;
    if (input.overrideType === 'SCHEDULED_WORKOUT' && templateId === null) {
      throw createAppError('ERR-VAL-INPUT', 'modelo obrigatório para agendamento pontual');
    }
    if (input.overrideType === 'REST_DAY' && templateId !== null) {
      throw createAppError('ERR-VAL-INPUT', 'dia de descanso não deve referenciar modelo');
    }
    const displayOrder = input.displayOrder ?? 1;
    const notes = normalizeOptionalNotes(input.notes, 250);
    const now = this.deps.clock();
    const id = resolveId(input.id);

    await this.deps.executor.run(
      `INSERT INTO calendar_day_overrides (
        id, calendar_date, override_type, template_id, display_order,
        notes, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL);`,
      [id, calendarDate, input.overrideType, templateId, displayOrder, notes, now, now],
    );

    const created = await this.deps.executor.getFirst<CalendarDayOverrideRow>(
      `SELECT ${SELECT_COLUMNS} FROM calendar_day_overrides WHERE id = ?;`,
      [id],
    );
    if (!created) {
      throw createAppError('ERR-INT-001', 'falha ao reler exceção de calendário criada');
    }
    return mapRow(created);
  }

  async listByDateRange(fromDate: string, toDate: string): Promise<CalendarDayOverride[]> {
    const rows = await this.deps.executor.getAll<CalendarDayOverrideRow>(
      `SELECT ${SELECT_COLUMNS}
       FROM calendar_day_overrides
       WHERE calendar_date >= ? AND calendar_date <= ? AND deleted_at IS NULL
       ORDER BY calendar_date ASC, display_order ASC, id ASC;`,
      [validateCivilDate(fromDate), validateCivilDate(toDate)],
    );
    return rows.map(mapRow);
  }

  async softDelete(id: string): Promise<void> {
    const now = this.deps.clock();
    const result = await this.deps.executor.run(
      'UPDATE calendar_day_overrides SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL;',
      [now, now, id],
    );
    if (result.changes === 0) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'exceção de calendário');
    }
  }

  async softDeleteFutureByTemplate(templateId: string, todayLocalDate: string): Promise<number> {
    const now = this.deps.clock();
    const result = await this.deps.executor.run(
      `UPDATE calendar_day_overrides
       SET deleted_at = ?, updated_at = ?
       WHERE template_id = ? AND calendar_date > ? AND deleted_at IS NULL;`,
      [now, now, templateId, validateCivilDate(todayLocalDate)],
    );
    return result.changes;
  }

  async listAllRecords(): Promise<CalendarDayOverride[]> {
    const rows = await this.deps.executor.getAll<CalendarDayOverrideRow>(
      `SELECT ${SELECT_COLUMNS} FROM calendar_day_overrides ORDER BY id ASC;`,
    );
    return rows.map(mapRow);
  }

  async insertRecord(record: CalendarDayOverride): Promise<void> {
    await this.deps.executor.run(
      `INSERT INTO calendar_day_overrides (
        id, calendar_date, override_type, template_id, display_order,
        notes, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        record.id,
        record.calendarDate,
        record.overrideType,
        record.templateId,
        record.displayOrder,
        record.notes,
        record.createdAt,
        record.updatedAt,
        record.deletedAt,
      ],
    );
  }
}
