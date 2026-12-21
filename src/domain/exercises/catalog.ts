/**
 * Sugestões abertas e validações puras do Módulo 1 — Exercícios.
 * O usuário pode escolher uma sugestão ou informar texto livre personalizado.
 */
import type { LoadModality, LoadUnit } from '../entities/types';
import { LOAD_MODALITIES, LOAD_UNITS } from '../entities/types';
import type { NewExerciseInput } from '../repositories/contracts';
import type { AppError } from '../errors/AppError';
import { createAppError } from '../errors/codes';
import { err, ok } from '../result/Result';
import type { Result } from '../result/Result';

export const SUGGESTED_MUSCLE_GROUPS: readonly string[] = [
  'Quadríceps',
  'Posteriores',
  'Glúteos',
  'Costas',
  'Peito',
  'Ombros',
  'Bíceps',
  'Tríceps',
  'Abdômen',
  'Panturrilhas',
  'Corpo Inteiro',
];

export const SUGGESTED_EQUIPMENTS: readonly string[] = [
  'Barra',
  'Halteres',
  'Máquina',
  'Cabo / Polia',
  'Peso Corporal',
  'Smith',
  'Kettlebell',
  'Elástico',
];

export const LOAD_MODALITY_LABELS: Readonly<Record<LoadModality, string>> = {
  EXTERNAL_TOTAL: 'Carga Externa Total',
  EXTERNAL_UNILATERAL: 'Carga Unilateral / Por Lado',
  BODYWEIGHT: 'Peso Corporal',
  BODYWEIGHT_PLUS_LOAD: 'Peso Corporal + Carga Adicional',
  ASSISTED: 'Assistido / Contrapeso',
};

export interface ValidatedExerciseInput {
  readonly id?: string;
  readonly name: string;
  readonly muscleGroup: string;
  readonly equipment: string;
  readonly loadModality: LoadModality;
  readonly defaultLoadUnit: LoadUnit;
  readonly notes: string | null;
}

function cleanSpaces(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

export function validateExerciseInput(
  input: NewExerciseInput,
): Result<ValidatedExerciseInput, AppError> {
  const name = cleanSpaces(input.name);
  if (name.length < 2) {
    return err(createAppError('ERR-VAL-002', 'mín. 2 caracteres'));
  }
  if (name.length > 80) {
    return err(createAppError('ERR-VAL-006', 'nome do exercício (máx. 80 caracteres)'));
  }

  const muscleGroup = cleanSpaces(input.muscleGroup);
  if (muscleGroup.length < 2) {
    return err(createAppError('ERR-VAL-INPUT', 'grupo muscular obrigatório (mín. 2 caracteres)'));
  }
  if (muscleGroup.length > 50) {
    return err(createAppError('ERR-VAL-006', 'grupo muscular (máx. 50 caracteres)'));
  }

  const equipment = cleanSpaces(input.equipment);
  if (equipment.length < 2) {
    return err(createAppError('ERR-VAL-INPUT', 'equipamento obrigatório (mín. 2 caracteres)'));
  }
  if (equipment.length > 50) {
    return err(createAppError('ERR-VAL-006', 'equipamento (máx. 50 caracteres)'));
  }

  if (!LOAD_MODALITIES.includes(input.loadModality)) {
    return err(createAppError('ERR-VAL-INPUT', 'modalidade de carga inválida'));
  }

  const defaultLoadUnit: LoadUnit = input.defaultLoadUnit ?? 'kg';
  if (!LOAD_UNITS.includes(defaultLoadUnit)) {
    return err(createAppError('ERR-VAL-INPUT', 'unidade de carga inválida'));
  }

  const rawNotes = input.notes ?? null;
  const notes = rawNotes === null ? null : rawNotes.trim().length === 0 ? null : rawNotes.trim();
  if (notes !== null && notes.length > 500) {
    return err(createAppError('ERR-VAL-006', 'observações do exercício (máx. 500 caracteres)'));
  }

  return ok({
    id: input.id,
    name,
    muscleGroup,
    equipment,
    loadModality: input.loadModality,
    defaultLoadUnit,
    notes,
  });
}
