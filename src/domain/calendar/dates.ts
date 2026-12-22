/**
 * Aritmética pura de datas civis (`YYYY-MM-DD`) baseada em `Date.UTC` + `getUTC*`.
 * Garante imunidade total a fuso horário local e horário de verão (DST).
 */

export const MONTH_NAMES_PT_BR: readonly string[] = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export const WEEKDAY_NAMES_PT_BR: readonly string[] = [
  'Domingo',
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
];

/** Ordem padrão de exibição semanal: Segunda (1) → Domingo (0). */
export const WEEKDAY_ORDER_MON_FIRST: readonly number[] = [1, 2, 3, 4, 5, 6, 0];

export const WEEKDAY_SHORT_MON_FIRST: readonly string[] = [
  'Seg',
  'Ter',
  'Qua',
  'Qui',
  'Sex',
  'Sáb',
  'Dom',
];

export interface CivilDateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

export interface MonthGridCell {
  readonly date: string;
  readonly dayNumber: number;
  readonly dayOfWeek: number;
  readonly isCurrentMonth: boolean;
}

export function parseCivilDateParts(civilDate: string): CivilDateParts {
  const parts = civilDate.split('-');
  return {
    year: Number(parts[0] ?? 1970),
    month: Number(parts[1] ?? 1),
    day: Number(parts[2] ?? 1),
  };
}

export function formatCivilDateParts(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function addDaysCivil(civilDate: string, deltaDays: number): string {
  const { year, month, day } = parseCivilDateParts(civilDate);
  const utc = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return formatCivilDateParts(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate());
}

export function addMonthsCivil(
  year: number,
  month: number,
  deltaMonths: number,
): { readonly year: number; readonly month: number } {
  const utc = new Date(Date.UTC(year, month - 1 + deltaMonths, 1));
  return { year: utc.getUTCFullYear(), month: utc.getUTCMonth() + 1 };
}

/** Retorna `0` (Domingo) .. `6` (Sábado) sem depender do fuso horário da máquina. */
export function getDayOfWeekCivil(civilDate: string): number {
  const { year, month, day } = parseCivilDateParts(civilDate);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function toLocalCivilDate(date: Date = new Date()): string {
  return formatCivilDateParts(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

/**
 * Converte um instante ISO UTC para data civil usando explicitamente `timezoneOffsetMinutes`
 * (ex.: `-180` para UTC-3), evitando qualquer deslocamento indevido pela máquina executora.
 */
export function toCivilDateForOffset(isoUtc: string, timezoneOffsetMinutes: number): string {
  const utcMs = Date.parse(isoUtc);
  const shifted = new Date(utcMs + timezoneOffsetMinutes * 60_000);
  return formatCivilDateParts(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth() + 1,
    shifted.getUTCDate(),
  );
}

/** Retorna a segunda-feira da semana civil que contém `civilDate`. */
export function getWeekStartMonday(civilDate: string): string {
  const dayOfWeek = getDayOfWeekCivil(civilDate);
  const offsetFromMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  return addDaysCivil(civilDate, offsetFromMonday);
}

/** Retorna as 7 datas civis (Segunda..Domingo) da semana que contém `referenceDate`. */
export function buildWeekDates(referenceDate: string): readonly string[] {
  const start = getWeekStartMonday(referenceDate);
  const dates: string[] = [];
  for (let offset = 0; offset < 7; offset += 1) {
    dates.push(addDaysCivil(start, offset));
  }
  return dates;
}

/** Constrói grade mensal em semanas completas (Segunda..Domingo), com 35 ou 42 células. */
export function buildMonthGrid(year: number, month: number): readonly MonthGridCell[] {
  const firstDay = formatCivilDateParts(year, month, 1);
  const gridStart = getWeekStartMonday(firstDay);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const lastDay = formatCivilDateParts(year, month, daysInMonth);
  const lastWeekStart = getWeekStartMonday(lastDay);
  const gridEnd = addDaysCivil(lastWeekStart, 6);

  const cells: MonthGridCell[] = [];
  let cursor = gridStart;
  while (cursor <= gridEnd) {
    const parts = parseCivilDateParts(cursor);
    cells.push({
      date: cursor,
      dayNumber: parts.day,
      dayOfWeek: getDayOfWeekCivil(cursor),
      isCurrentMonth: parts.year === year && parts.month === month,
    });
    cursor = addDaysCivil(cursor, 1);
  }
  return cells;
}

export function formatMonthYearLabel(year: number, month: number): string {
  const name = MONTH_NAMES_PT_BR[month - 1] ?? '';
  return `${name} de ${year}`;
}

export function formatWeekdayWithDatePtBr(civilDate: string): string {
  const { year, month, day } = parseCivilDateParts(civilDate);
  const weekday = WEEKDAY_NAMES_PT_BR[getDayOfWeekCivil(civilDate)] ?? '';
  return `${weekday}, ${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
}
