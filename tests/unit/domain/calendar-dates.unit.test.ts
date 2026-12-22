import {
  addDaysCivil,
  addMonthsCivil,
  buildMonthGrid,
  buildWeekDates,
  formatMonthYearLabel,
  getDayOfWeekCivil,
  resolveCalendarDayBadge,
  toCivilDateForOffset,
} from '@/domain';

describe('Aritmética civil de calendário e fuso horário', () => {
  it('trata anos bissextos, virada de ano e adição de dias/meses sem deslocamento', () => {
    expect(addDaysCivil('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDaysCivil('2024-02-29', 1)).toBe('2024-03-01');
    expect(addDaysCivil('2025-02-28', 1)).toBe('2025-03-01');
    expect(addDaysCivil('2026-12-31', 1)).toBe('2027-01-01');

    expect(addMonthsCivil(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(addMonthsCivil(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
    expect(formatMonthYearLabel(2026, 12)).toBe('Dezembro de 2026');
  });

  it('converte timestamps UTC usando offset explícito sem deslocar data civil indevidamente', () => {
    // 2026-12-22T01:30:00Z em UTC-3 ainda é 2026-12-21; em UTC+9 já é 2026-12-22.
    expect(toCivilDateForOffset('2026-12-22T01:30:00.000Z', -180)).toBe('2026-12-21');
    expect(toCivilDateForOffset('2026-12-22T01:30:00.000Z', -480)).toBe('2026-12-21');
    expect(toCivilDateForOffset('2026-12-22T01:30:00.000Z', 540)).toBe('2026-12-22');
  });

  it('constrói semana Segunda..Domingo e grade mensal completa', () => {
    const week = buildWeekDates('2026-12-21'); // 21/12/2026 é segunda-feira
    expect(week).toEqual([
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
    ]);
    expect(getDayOfWeekCivil('2026-12-21')).toBe(1);
    expect(getDayOfWeekCivil('2026-12-27')).toBe(0);

    const grid = buildMonthGrid(2026, 12);
    expect(grid.length % 7).toBe(0);
    expect(grid.filter((cell) => cell.isCurrentMonth)).toHaveLength(31);
    expect(grid[0]?.dayOfWeek).toBe(1);
    expect(grid[grid.length - 1]?.dayOfWeek).toBe(0);
  });

  it('resolve badges separando planejado, descanso, concluído e misto', () => {
    expect(resolveCalendarDayBadge({ plannedCount: 0, completedCount: 0, isRestDay: false })).toBe(
      'EMPTY',
    );
    expect(resolveCalendarDayBadge({ plannedCount: 1, completedCount: 0, isRestDay: false })).toBe(
      'PLANNED',
    );
    expect(resolveCalendarDayBadge({ plannedCount: 0, completedCount: 0, isRestDay: true })).toBe(
      'REST',
    );
    expect(resolveCalendarDayBadge({ plannedCount: 1, completedCount: 1, isRestDay: false })).toBe(
      'COMPLETED',
    );
    expect(resolveCalendarDayBadge({ plannedCount: 0, completedCount: 1, isRestDay: true })).toBe(
      'MIXED',
    );
  });
});
