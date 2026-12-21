/**
 * Serialização CSV segura: RFC 4180 (aspas, vírgulas, quebras de linha) +
 * neutralização de CSV/Formula Injection (prefixo `'` em células iniciadas por = + - @ TAB CR).
 */

export type CsvCellValue = string | number | null | undefined;

const FORMULA_TRIGGERS = ['=', '+', '-', '@', '\t', '\r'];

function neutralizeFormula(text: string): string {
  const first = text.charAt(0);
  return FORMULA_TRIGGERS.includes(first) ? `'${text}` : text;
}

export function escapeCsvCell(value: CsvCellValue): string {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'number') {
    // Números válidos não são fórmulas; negativos não ocorrem nos dados de treino.
    return Number.isFinite(value) ? String(value) : '';
  }
  const neutralized = neutralizeFormula(value);
  const needsQuotes = /[",\t\r\n]/.test(neutralized) || neutralized !== neutralized.trim();
  const escaped = neutralized.replace(/"/g, '""');
  return needsQuotes ? `"${escaped}"` : escaped;
}

export function serializeCsv(
  headers: readonly string[],
  rows: readonly (readonly CsvCellValue[])[],
): string {
  const lines = [headers.map((header) => escapeCsvCell(header)).join(',')];
  for (const row of rows) {
    lines.push(row.map((cell) => escapeCsvCell(cell)).join(','));
  }
  return `${lines.join('\r\n')}\r\n`;
}
