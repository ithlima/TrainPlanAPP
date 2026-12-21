/** Limites oficiais de carga e repetições (DATA_DICTIONARY §1). */
export const MAX_LOAD_VALUE = 2000;
export const MIN_REPS_VALUE = 1;
export const MAX_REPS_VALUE = 999;

export function isValidLoadValue(value: unknown): value is number {
  return (
    typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= MAX_LOAD_VALUE
  );
}

/** Normaliza a carga para no máximo 2 casas decimais, evitando artefatos de ponto flutuante. */
export function normalizeLoadValue(value: number): number {
  return Math.round(value * 100) / 100;
}

export function isValidRepsValue(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= MIN_REPS_VALUE &&
    value <= MAX_REPS_VALUE
  );
}

/** Volume de uma série (carga × repetições) calculado em centésimos para evitar erro binário. */
export function calculateSetVolume(load: number, reps: number): number {
  return (Math.round(load * 100) * reps) / 100;
}
