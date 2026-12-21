/**
 * Validadores, parsers e helpers puros de renumeração do Módulo 2 — Criação de Modelos.
 * Nenhum import de React, Expo ou SQLite.
 */
import type { LoadUnit } from '../entities/types';
import { LOAD_UNITS } from '../entities/types';
import type { AppError } from '../errors/AppError';
import type { AppErrorCode } from '../errors/codes';
import { createAppError } from '../errors/codes';
import { err, ok } from '../result/Result';
import type { Result } from '../result/Result';

import type { TemplateBuilderDraft, TemplateExerciseDraft, TemplateSetDraft } from './types';

const MAX_LOAD_VALUE = 2000;
const MIN_REPS_VALUE = 1;
const MAX_REPS_VALUE = 999;

const DECIMAL_INPUT_PATTERN = /^\d+(?:[.,]\d+)?$/;
const INTEGER_INPUT_PATTERN = /^\d+$/;

function cleanSpaces(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

function isValidLoad(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= MAX_LOAD_VALUE;
}

function isValidReps(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_REPS_VALUE && value <= MAX_REPS_VALUE;
}

function roundLoad(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Faz o parse de uma carga digitada pelo usuário (aceita `,` ou `.` como separador decimal).
 * Rejeita valores vazios, negativos, não numéricos ou acima de 2000 com `ERR-VAL-004`.
 */
export function parseDecimalLoadInput(raw: string): Result<number, AppError> {
  const trimmed = raw.trim();
  if (trimmed.length === 0 || !DECIMAL_INPUT_PATTERN.test(trimmed)) {
    return err(createAppError('ERR-VAL-004'));
  }
  const normalized = trimmed.replace(',', '.');
  const parsed = Number(normalized);
  if (!isValidLoad(parsed)) {
    return err(createAppError('ERR-VAL-004'));
  }
  return ok(roundLoad(parsed));
}

/**
 * Faz o parse de repetições digitadas pelo usuário.
 * Rejeita zero, negativos, decimais (`10.5`, `10,5`) ou texto inválido com `ERR-VAL-003`.
 */
export function parsePositiveIntegerRepsInput(raw: string): Result<number, AppError> {
  const trimmed = raw.trim();
  if (trimmed.length === 0 || !INTEGER_INPUT_PATTERN.test(trimmed)) {
    return err(createAppError('ERR-VAL-003'));
  }
  const parsed = Number(trimmed);
  if (!isValidReps(parsed)) {
    return err(createAppError('ERR-VAL-003'));
  }
  return ok(parsed);
}

/** Formata carga e unidade em pt-BR (ex.: `10 kg`, `12,5 kg`). */
export function formatLoadValue(load: number, unit: LoadUnit): string {
  const rounded = roundLoad(load);
  const formatted = Number.isInteger(rounded) ? String(rounded) : String(rounded).replace('.', ',');
  return `${formatted} ${unit}`;
}

/** Formata uma data civil `YYYY-MM-DD` para `DD/MM/YYYY` sem conversão de fuso. */
export function formatCivilDatePtBr(civilDate: string): string {
  const parts = civilDate.split('-');
  if (parts.length !== 3) {
    return civilDate;
  }
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

/** Renumera séries continuamente (`1..M`) preservando os IDs estáveis. */
export function renumberSets(sets: readonly TemplateSetDraft[]): TemplateSetDraft[] {
  return sets.map((set, index) => ({
    ...set,
    setOrder: index + 1,
  }));
}

/** Renumera exercícios (`1..N`) e suas séries (`1..M`) preservando os IDs estáveis. */
export function renumberExercises(
  exercises: readonly TemplateExerciseDraft[],
): TemplateExerciseDraft[] {
  return exercises.map((exercise, index) => ({
    ...exercise,
    displayOrder: index + 1,
    sets: renumberSets(exercise.sets),
  }));
}

/** Move um item de `fromIndex` para `toIndex` em um array imutável. */
export function moveItem<T>(items: readonly T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length
  ) {
    return [...items];
  }
  const copy = [...items];
  const [moved] = copy.splice(fromIndex, 1);
  if (moved === undefined) {
    return [...items];
  }
  copy.splice(toIndex, 0, moved);
  return copy;
}

export interface TemplateValidationIssue {
  readonly code: AppErrorCode;
  readonly message: string;
  readonly exerciseIndex?: number;
  readonly setIndex?: number;
}

export interface TemplateValidationResult {
  readonly valid: boolean;
  readonly issues: readonly TemplateValidationIssue[];
}

function validateSetFields(
  set: TemplateSetDraft,
  exerciseIndex: number,
  setIndex: number,
  issues: TemplateValidationIssue[],
): void {
  if (!isValidReps(set.initialReps)) {
    issues.push({
      code: 'ERR-VAL-003',
      message: `Exercício ${exerciseIndex + 1}, Série ${setIndex + 1}: repetições devem ser inteiro positivo (1 a 999).`,
      exerciseIndex,
      setIndex,
    });
  }
  if (!isValidLoad(set.initialLoad)) {
    issues.push({
      code: 'ERR-VAL-004',
      message: `Exercício ${exerciseIndex + 1}, Série ${setIndex + 1}: carga deve estar entre 0 e 2000.`,
      exerciseIndex,
      setIndex,
    });
  }
  if (!LOAD_UNITS.includes(set.loadUnit)) {
    issues.push({
      code: 'ERR-VAL-INPUT',
      message: `Exercício ${exerciseIndex + 1}, Série ${setIndex + 1}: unidade de carga inválida.`,
      exerciseIndex,
      setIndex,
    });
  }
}

/** Validação completa para salvar/publicar um modelo como `ACTIVE` (`RN-M02-01..05`). */
export function validateTemplateDraftForActivation(
  draft: TemplateBuilderDraft,
): TemplateValidationResult {
  const issues: TemplateValidationIssue[] = [];
  const title = cleanSpaces(draft.title);

  if (title.length < 2) {
    issues.push({
      code: 'ERR-VAL-001',
      message: 'Informe um título para o treino (mín. 2 caracteres).',
    });
  } else if (title.length > 100) {
    issues.push({
      code: 'ERR-VAL-006',
      message: 'O título do treino deve ter no máximo 100 caracteres.',
    });
  }

  if (draft.notes !== null && draft.notes.trim().length > 500) {
    issues.push({
      code: 'ERR-VAL-006',
      message: 'As observações do treino devem ter no máximo 500 caracteres.',
    });
  }

  if (draft.exercises.length === 0) {
    issues.push({
      code: 'ERR-VAL-005',
      message: 'Adicione ao menos 1 exercício ao treino.',
    });
    return { valid: false, issues };
  }

  draft.exercises.forEach((exercise, exerciseIndex) => {
    const label = exercise.exerciseNameSnapshot ?? `Exercício ${exerciseIndex + 1}`;
    if (exercise.notes !== null && exercise.notes.trim().length > 500) {
      issues.push({
        code: 'ERR-VAL-006',
        message: `${label}: observações devem ter no máximo 500 caracteres.`,
        exerciseIndex,
      });
    }
    if (exercise.sets.length === 0) {
      issues.push({
        code: 'ERR-VAL-005',
        message: `${label}: adicione ao menos 1 série válida.`,
        exerciseIndex,
      });
      return;
    }
    exercise.sets.forEach((set, setIndex) => {
      validateSetFields(set, exerciseIndex, setIndex, issues);
    });
  });

  return { valid: issues.length === 0, issues };
}

/** Validação permissiva para salvar rascunho (`DRAFT`): permite título vazio ou 0 séries. */
export function validateTemplateDraftForSaveAsDraft(
  draft: TemplateBuilderDraft,
): TemplateValidationResult {
  const issues: TemplateValidationIssue[] = [];
  const title = cleanSpaces(draft.title);

  if (title.length > 100) {
    issues.push({
      code: 'ERR-VAL-006',
      message: 'O título do treino deve ter no máximo 100 caracteres.',
    });
  }

  if (draft.notes !== null && draft.notes.trim().length > 500) {
    issues.push({
      code: 'ERR-VAL-006',
      message: 'As observações do treino devem ter no máximo 500 caracteres.',
    });
  }

  draft.exercises.forEach((exercise, exerciseIndex) => {
    if (exercise.notes !== null && exercise.notes.trim().length > 500) {
      issues.push({
        code: 'ERR-VAL-006',
        message: `Exercício ${exerciseIndex + 1}: observações devem ter no máximo 500 caracteres.`,
        exerciseIndex,
      });
    }
    exercise.sets.forEach((set, setIndex) => {
      validateSetFields(set, exerciseIndex, setIndex, issues);
    });
  });

  return { valid: issues.length === 0, issues };
}
