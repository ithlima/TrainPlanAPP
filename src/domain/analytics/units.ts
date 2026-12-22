/**
 * Conversão determinística e segura de unidades de carga (MOD-08).
 * Evita somar ou comparar `kg` e `lb` sem conversão explícita.
 */
import type { LoadUnit } from '../entities/types';

import type { ExerciseSessionRecord } from './types';

export const LB_TO_KG = 0.45359237;
export const KG_TO_LB = 1 / LB_TO_KG;

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function convertLoadUnit(load: number, from: LoadUnit, to: LoadUnit): number {
  if (from === to) {
    return round2(load);
  }
  if (from === 'lb' && to === 'kg') {
    return round2(load * LB_TO_KG);
  }
  return round2(load * KG_TO_LB);
}

export function detectUnitsInRecords(
  records: readonly ExerciseSessionRecord[],
): readonly LoadUnit[] {
  const units = new Set<LoadUnit>();
  for (const record of records) {
    for (const set of record.sets) {
      units.add(set.loadUnit);
    }
  }
  const result: LoadUnit[] = [];
  if (units.has('kg')) {
    result.push('kg');
  }
  if (units.has('lb')) {
    result.push('lb');
  }
  return result;
}
