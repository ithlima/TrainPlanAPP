const CIVIL_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const LOCAL_TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/;
const ISO_UTC_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

/** Valida data civil local `YYYY-MM-DD` real (inclui anos bissextos). */
export function isValidCivilDate(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  const match = CIVIL_DATE_PATTERN.exec(value);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 9999 || month < 1 || month > 12) {
    return false;
  }
  return day >= 1 && day <= daysInMonth(year, month);
}

/** Valida horário civil local `HH:MM:SS`. */
export function isValidLocalTime(value: unknown): value is string {
  return typeof value === 'string' && LOCAL_TIME_PATTERN.test(value);
}

/** Valida timestamp técnico ISO-8601 UTC (`YYYY-MM-DDTHH:mm:ss(.sss)Z`). */
export function isValidIsoTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || !ISO_UTC_PATTERN.test(value)) {
    return false;
  }
  if (!isValidCivilDate(value.slice(0, 10))) {
    return false;
  }
  return !Number.isNaN(Date.parse(value));
}

/** Timestamp técnico atual em ISO-8601 UTC. */
export function nowIsoTimestamp(): string {
  return new Date().toISOString();
}
