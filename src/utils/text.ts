/**
 * Normaliza texto para busca e unicidade: remove espaços nas pontas, acentos (NFD),
 * converte para minúsculas e colapsa espaços internos.
 */
export function normalizeSearchText(input: string): string {
  return input
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

/** Remove espaços nas pontas e colapsa espaços internos, preservando acentos e caixa. */
export function collapseWhitespace(input: string): string {
  return input.trim().replace(/\s+/g, ' ');
}
