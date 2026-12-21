import type { AtomicRunner, SqlExecutor } from '@/database';
import { createAppError } from '@/domain';
import type {
  HistoricalRectificationOptions,
  StructuralChangeOptions,
  WorkoutSessionStatus,
  WorkoutTemplateStatus,
} from '@/domain';
import {
  collapseWhitespace,
  generateUuid,
  isValidCivilDate,
  isValidLoadValue,
  isValidLocalTime,
  isValidRepsValue,
  normalizeLoadValue,
  nowIsoTimestamp,
} from '@/utils';

export type RepositoryClock = () => string;

export interface RepositoryDeps {
  readonly executor: SqlExecutor;
  readonly atomic: AtomicRunner;
  readonly clock: RepositoryClock;
}

export const DEFAULT_CLOCK: RepositoryClock = nowIsoTimestamp;

export const REORDER_TEMP_OFFSET = 1_000_000;

export function resolveId(explicitId?: string): string {
  return explicitId ?? generateUuid();
}

export function normalizeRequiredText(
  value: string,
  minLength: number,
  maxLength: number,
  errorCode: 'ERR-VAL-001' | 'ERR-VAL-002' | 'ERR-VAL-INPUT' | 'ERR-VAL-006',
  fieldLabel: string,
): string {
  const cleaned = collapseWhitespace(value);
  if (cleaned.length < minLength) {
    throw createAppError(errorCode, fieldLabel);
  }
  if (cleaned.length > maxLength) {
    throw createAppError('ERR-VAL-006', fieldLabel);
  }
  return cleaned;
}

export function normalizeOptionalNotes(
  value: string | null | undefined,
  maxLength: number,
): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (trimmed.length > maxLength) {
    throw createAppError('ERR-VAL-006', `máx. ${maxLength} caracteres`);
  }
  return trimmed;
}

export function validateAndNormalizeLoad(value: number): number {
  if (!isValidLoadValue(value)) {
    throw createAppError('ERR-VAL-004');
  }
  return normalizeLoadValue(value);
}

export function validateReps(value: number): number {
  if (!isValidRepsValue(value)) {
    throw createAppError('ERR-VAL-003');
  }
  return value;
}

export function validateCivilDate(value: string): string {
  if (!isValidCivilDate(value)) {
    throw createAppError('ERR-VAL-INPUT', 'data civil inválida (esperado YYYY-MM-DD)');
  }
  return value;
}

export function validateLocalTime(value: string): string {
  if (!isValidLocalTime(value)) {
    throw createAppError('ERR-VAL-INPUT', 'horário local inválido (esperado HH:MM:SS)');
  }
  return value;
}

export function assertStructuralConfirmation(options: StructuralChangeOptions): void {
  if (options.confirmStructuralChange !== true) {
    throw createAppError('ERR-DOM-STRUCTURAL-CONFIRMATION');
  }
}

export function assertHistoricalRectificationConfirmation(
  options: HistoricalRectificationOptions,
): void {
  if (options.confirmHistoricalRectification !== true) {
    throw createAppError('ERR-DOM-RECTIFICATION-CONFIRMATION');
  }
}

export function validateOrderedIdsMatch(
  currentIds: readonly string[],
  orderedIds: readonly string[],
): void {
  if (currentIds.length !== orderedIds.length) {
    throw createAppError('ERR-DOM-REORDER-MISMATCH');
  }
  const currentSet = new Set(currentIds);
  const seen = new Set<string>();
  for (const id of orderedIds) {
    if (!currentSet.has(id) || seen.has(id)) {
      throw createAppError('ERR-DOM-REORDER-MISMATCH');
    }
    seen.add(id);
  }
}

/**
 * Reordena itens sujeitos a índice UNIQUE `(parent_id, order)` usando shift positivo
 * (`+1000000`) antes de gravar `1..N`, evitando colisão transitória no SQLite.
 */
export async function reorderWithTempShift(
  tx: SqlExecutor,
  tableName:
    'workout_template_exercises' | 'workout_template_sets' | 'session_exercises' | 'session_sets',
  orderColumn: 'display_order' | 'set_order' | 'set_number',
  orderedIds: readonly string[],
  now: string,
): Promise<void> {
  if (orderedIds.length === 0) {
    return;
  }
  for (let index = 0; index < orderedIds.length; index += 1) {
    const id = orderedIds[index];
    if (id === undefined) {
      continue;
    }
    await tx.run(
      `UPDATE ${tableName} SET ${orderColumn} = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL;`,
      [REORDER_TEMP_OFFSET + index + 1, now, id],
    );
  }
  for (let index = 0; index < orderedIds.length; index += 1) {
    const id = orderedIds[index];
    if (id === undefined) {
      continue;
    }
    await tx.run(
      `UPDATE ${tableName} SET ${orderColumn} = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL;`,
      [index + 1, now, id],
    );
  }
}

export async function getTemplateStatus(
  executor: SqlExecutor,
  templateId: string,
): Promise<WorkoutTemplateStatus> {
  const row = await executor.getFirst<{ status: WorkoutTemplateStatus }>(
    'SELECT status FROM workout_templates WHERE id = ? AND deleted_at IS NULL;',
    [templateId],
  );
  if (!row) {
    throw createAppError('ERR-DOM-NOT-FOUND', 'modelo de treino');
  }
  return row.status;
}

export async function getTemplateIdByExercise(
  executor: SqlExecutor,
  templateExerciseId: string,
): Promise<{ templateId: string; templateStatus: WorkoutTemplateStatus }> {
  const row = await executor.getFirst<{
    template_id: string;
    template_status: WorkoutTemplateStatus;
  }>(
    `SELECT wte.template_id, wt.status AS template_status
     FROM workout_template_exercises wte
     INNER JOIN workout_templates wt ON wt.id = wte.template_id
     WHERE wte.id = ? AND wte.deleted_at IS NULL AND wt.deleted_at IS NULL;`,
    [templateExerciseId],
  );
  if (!row) {
    throw createAppError('ERR-DOM-NOT-FOUND', 'exercício do modelo');
  }
  return { templateId: row.template_id, templateStatus: row.template_status };
}

export async function bumpTemplateVersionIfNeeded(
  tx: SqlExecutor,
  templateId: string,
  templateStatus: WorkoutTemplateStatus,
  options: StructuralChangeOptions,
  now: string,
): Promise<void> {
  if (templateStatus === 'DRAFT') {
    await tx.run('UPDATE workout_templates SET updated_at = ? WHERE id = ?;', [now, templateId]);
    return;
  }
  assertStructuralConfirmation(options);
  if (options.skipVersionBump === true) {
    await tx.run('UPDATE workout_templates SET updated_at = ? WHERE id = ?;', [now, templateId]);
    return;
  }
  await tx.run(
    'UPDATE workout_templates SET structural_version = structural_version + 1, updated_at = ? WHERE id = ?;',
    [now, templateId],
  );
}

export async function assertSessionMutable(
  executor: SqlExecutor,
  sessionId: string,
): Promise<WorkoutSessionStatus> {
  const row = await executor.getFirst<{ status: WorkoutSessionStatus }>(
    'SELECT status FROM workout_sessions WHERE id = ? AND deleted_at IS NULL;',
    [sessionId],
  );
  if (!row) {
    throw createAppError('ERR-DOM-NOT-FOUND', 'sessão');
  }
  if (row.status === 'COMPLETED') {
    throw createAppError('ERR-INT-002');
  }
  return row.status;
}

export async function getSessionStatusBySessionExercise(
  executor: SqlExecutor,
  sessionExerciseId: string,
): Promise<{ sessionId: string; status: WorkoutSessionStatus }> {
  const row = await executor.getFirst<{ session_id: string; status: WorkoutSessionStatus }>(
    `SELECT se.session_id, ws.status
     FROM session_exercises se
     INNER JOIN workout_sessions ws ON ws.id = se.session_id
     WHERE se.id = ? AND se.deleted_at IS NULL AND ws.deleted_at IS NULL;`,
    [sessionExerciseId],
  );
  if (!row) {
    throw createAppError('ERR-DOM-NOT-FOUND', 'exercício da sessão');
  }
  return { sessionId: row.session_id, status: row.status };
}

export async function assertNextOrder(
  executor: SqlExecutor,
  sql: string,
  parentId: string,
): Promise<number> {
  const row = await executor.getFirst<{ max_order: number | null }>(sql, [parentId]);
  return (row?.max_order ?? 0) + 1;
}
