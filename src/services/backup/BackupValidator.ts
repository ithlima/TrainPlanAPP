/**
 * Validação pura e em memória do envelope de backup JSON versionado (Spec 009).
 * Garante que nenhuma escrita ocorra no SQLite antes da aprovação integral.
 */
import {
  ACCEPTED_BACKUP_APP_IDS,
  BACKUP_APP_ID,
  BACKUP_COLLECTION_NAMES,
  BACKUP_V1_COLLECTION_NAMES,
  CALENDAR_OVERRIDE_TYPES,
  CURRENT_SCHEMA_VERSION,
  EXERCISE_STATUSES,
  LOAD_MODALITIES,
  LOAD_UNITS,
  PLANNED_SOURCES,
  SCHEDULE_ENTRY_TYPES,
  SESSION_CREATION_TYPES,
  SET_COMPLETION_STATUSES,
  SUPPORTED_BACKUP_MAJOR_VERSION,
  SUPPORTED_BACKUP_SCHEMA_VERSIONS,
  WORKOUT_SESSION_STATUSES,
  WORKOUT_TEMPLATE_STATUSES,
} from '@/domain';
import type {
  BackupCollectionName,
  BackupCollections,
  BackupCounts,
  BackupEnvelope,
  BackupValidationIssue,
  BackupValidationResult,
  CalendarDayOverride,
  Exercise,
  ExerciseProgressionSettings,
  SessionExercise,
  SessionSet,
  TemplateSetLatestReference,
  WeeklySchedule,
  WorkoutSession,
  WorkoutTemplate,
  WorkoutTemplateExercise,
  WorkoutTemplateSet,
} from '@/domain';
import {
  isValidCivilDate,
  isValidIsoTimestamp,
  isValidLoadValue,
  isValidLocalTime,
  isValidRepsValue,
  sha256Hex,
  stableStringify,
} from '@/utils';

const SEMVER_PATTERN = /^(\d+)\.(\d+)\.(\d+)$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown, min = 1, max = 1000): value is string {
  return typeof value === 'string' && value.trim().length >= min && value.length <= max;
}

function isNullableString(value: unknown, max = 500): value is string | null {
  return value === null || (typeof value === 'string' && value.length <= max);
}

function isNullableIso(value: unknown): value is string | null {
  return value === null || isValidIsoTimestamp(value);
}

function isPositiveInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1;
}

function isOneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value);
}

function sortByKey<T>(items: readonly T[], keySelector: (item: T) => string): T[] {
  return [...items].sort((left, right) => keySelector(left).localeCompare(keySelector(right)));
}

export function canonicalizeBackupData(data: BackupCollections): BackupCollections {
  return {
    exercises: sortByKey(data.exercises, (item) => item.id),
    workoutTemplates: sortByKey(data.workoutTemplates, (item) => item.id),
    workoutTemplateExercises: sortByKey(data.workoutTemplateExercises, (item) => item.id),
    workoutTemplateSets: sortByKey(data.workoutTemplateSets, (item) => item.id),
    templateSetLatestReferences: sortByKey(
      data.templateSetLatestReferences,
      (item) => item.templateSetId,
    ),
    workoutSessions: sortByKey(data.workoutSessions, (item) => item.id),
    sessionExercises: sortByKey(data.sessionExercises, (item) => item.id),
    sessionSets: sortByKey(data.sessionSets, (item) => item.id),
    weeklySchedules: sortByKey(data.weeklySchedules, (item) => item.id),
    calendarDayOverrides: sortByKey(data.calendarDayOverrides, (item) => item.id),
    exerciseProgressionSettings: sortByKey(
      data.exerciseProgressionSettings,
      (item) => item.exerciseId,
    ),
  };
}

export function computeBackupCounts(data: BackupCollections): BackupCounts {
  return {
    exercises: data.exercises.length,
    workoutTemplates: data.workoutTemplates.length,
    workoutTemplateExercises: data.workoutTemplateExercises.length,
    workoutTemplateSets: data.workoutTemplateSets.length,
    templateSetLatestReferences: data.templateSetLatestReferences.length,
    workoutSessions: data.workoutSessions.length,
    sessionExercises: data.sessionExercises.length,
    sessionSets: data.sessionSets.length,
    weeklySchedules: data.weeklySchedules.length,
    calendarDayOverrides: data.calendarDayOverrides.length,
    exerciseProgressionSettings: data.exerciseProgressionSettings.length,
  };
}

export function computeBackupIntegrityHash(
  data: BackupCollections,
  schemaVersion: number = CURRENT_SCHEMA_VERSION,
): string {
  const canonical = canonicalizeBackupData(data);
  if (schemaVersion === 1) {
    const v1Canonical = {
      exercises: canonical.exercises,
      workoutTemplates: canonical.workoutTemplates,
      workoutTemplateExercises: canonical.workoutTemplateExercises,
      workoutTemplateSets: canonical.workoutTemplateSets,
      templateSetLatestReferences: canonical.templateSetLatestReferences,
      workoutSessions: canonical.workoutSessions,
      sessionExercises: canonical.sessionExercises,
      sessionSets: canonical.sessionSets,
      weeklySchedules: canonical.weeklySchedules,
      calendarDayOverrides: canonical.calendarDayOverrides,
    };
    return sha256Hex(stableStringify(v1Canonical));
  }
  return sha256Hex(stableStringify(canonical));
}

function pushIssue(
  issues: BackupValidationIssue[],
  code: BackupValidationIssue['code'],
  path: string,
  message: string,
): void {
  issues.push({ code, path, message });
}

function collectUniqueIds(
  items: readonly unknown[],
  key: string,
  collectionPath: string,
  issues: BackupValidationIssue[],
): Set<string> {
  const ids = new Set<string>();
  items.forEach((item, index) => {
    if (!isRecord(item)) {
      pushIssue(issues, 'ERR-BKP-004', `${collectionPath}[${index}]`, 'Registro deve ser objeto.');
      return;
    }
    const id = item[key];
    if (!isNonEmptyString(id, 1, 128)) {
      pushIssue(issues, 'ERR-BKP-004', `${collectionPath}[${index}].${key}`, 'ID inválido.');
      return;
    }
    if (ids.has(id)) {
      pushIssue(issues, 'ERR-BKP-004', `${collectionPath}[${index}].${key}`, `ID duplicado: ${id}`);
      return;
    }
    ids.add(id);
  });
  return ids;
}

function validateExercises(
  items: readonly unknown[],
  issues: BackupValidationIssue[],
): Set<string> {
  const ids = collectUniqueIds(items, 'id', 'data.exercises', issues);
  items.forEach((item, index) => {
    const path = `data.exercises[${index}]`;
    if (!isRecord(item)) {
      return;
    }
    if (!isNonEmptyString(item.name, 2, 80)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.name`, 'Nome de exercício inválido.');
    }
    if (!isNonEmptyString(item.normalizedName, 2, 80)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.normalizedName`, 'Nome normalizado inválido.');
    }
    if (!isNonEmptyString(item.muscleGroup, 2, 50)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.muscleGroup`, 'Grupo muscular inválido.');
    }
    if (!isNonEmptyString(item.equipment, 2, 50)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.equipment`, 'Equipamento inválido.');
    }
    if (!isOneOf(item.loadModality, LOAD_MODALITIES)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.loadModality`, 'Modalidade de carga inválida.');
    }
    if (!isOneOf(item.defaultLoadUnit, LOAD_UNITS)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.defaultLoadUnit`, 'Unidade de carga inválida.');
    }
    if (!isOneOf(item.status, EXERCISE_STATUSES)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.status`, 'Status inválido.');
    }
    if (!isNullableString(item.notes, 500)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.notes`, 'Notas inválidas.');
    }
    if (!isValidIsoTimestamp(item.createdAt) || !isValidIsoTimestamp(item.updatedAt)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}`, 'Timestamps inválidos.');
    }
    if (!isNullableIso(item.archivedAt) || !isNullableIso(item.deletedAt)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}`, 'Timestamps opcionais inválidos.');
    }
    if (item.status === 'ARCHIVED' && item.archivedAt === null) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.archivedAt`, 'Obrigatório quando ARCHIVED.');
    }
  });
  return ids;
}

function validateTemplates(
  items: readonly unknown[],
  issues: BackupValidationIssue[],
): Set<string> {
  const ids = collectUniqueIds(items, 'id', 'data.workoutTemplates', issues);
  items.forEach((item, index) => {
    const path = `data.workoutTemplates[${index}]`;
    if (!isRecord(item)) {
      return;
    }
    if (!isOneOf(item.status, WORKOUT_TEMPLATE_STATUSES)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.status`, 'Status de modelo inválido.');
    }
    const minTitle = item.status === 'DRAFT' ? 0 : 2;
    if (
      typeof item.title !== 'string' ||
      item.title.trim().length < minTitle ||
      item.title.length > 100
    ) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.title`, 'Título de modelo inválido.');
    }
    if (!isPositiveInt(item.structuralVersion)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.structuralVersion`, 'Versão estrutural inválida.');
    }
    if (!isNullableString(item.createdFromSessionId, 128)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.createdFromSessionId`, 'Referência inválida.');
    }
    if (!isNullableString(item.notes, 500)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.notes`, 'Notas inválidas.');
    }
    if (!isValidIsoTimestamp(item.createdAt) || !isValidIsoTimestamp(item.updatedAt)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}`, 'Timestamps inválidos.');
    }
    if (!isNullableIso(item.archivedAt) || !isNullableIso(item.deletedAt)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}`, 'Timestamps opcionais inválidos.');
    }
    if (item.status === 'ARCHIVED' && item.archivedAt === null) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.archivedAt`, 'Obrigatório quando ARCHIVED.');
    }
  });
  return ids;
}

function validateTemplateExercises(
  items: readonly unknown[],
  templateIds: Set<string>,
  exerciseIds: Set<string>,
  issues: BackupValidationIssue[],
): Set<string> {
  const ids = collectUniqueIds(items, 'id', 'data.workoutTemplateExercises', issues);
  items.forEach((item, index) => {
    const path = `data.workoutTemplateExercises[${index}]`;
    if (!isRecord(item)) {
      return;
    }
    if (typeof item.templateId !== 'string' || !templateIds.has(item.templateId)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.templateId`, 'Modelo referenciado inexistente.');
    }
    if (typeof item.exerciseId !== 'string' || !exerciseIds.has(item.exerciseId)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.exerciseId`, 'Exercício referenciado inexistente.');
    }
    if (!isNonEmptyString(item.exerciseNameSnapshot, 2, 80)) {
      pushIssue(
        issues,
        'ERR-BKP-004',
        `${path}.exerciseNameSnapshot`,
        'Snapshot de nome inválido.',
      );
    }
    if (!isOneOf(item.loadModalitySnapshot, LOAD_MODALITIES)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.loadModalitySnapshot`, 'Modalidade inválida.');
    }
    if (!isOneOf(item.defaultUnitSnapshot, LOAD_UNITS)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.defaultUnitSnapshot`, 'Unidade inválida.');
    }
    if (!isPositiveInt(item.displayOrder)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.displayOrder`, 'Ordem inválida.');
    }
    if (!isValidIsoTimestamp(item.createdAt) || !isValidIsoTimestamp(item.updatedAt)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}`, 'Timestamps inválidos.');
    }
    if (!isNullableIso(item.deletedAt)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.deletedAt`, 'Timestamp inválido.');
    }
  });
  return ids;
}

function validateTemplateSets(
  items: readonly unknown[],
  templateExerciseIds: Set<string>,
  issues: BackupValidationIssue[],
): Set<string> {
  const ids = collectUniqueIds(items, 'id', 'data.workoutTemplateSets', issues);
  items.forEach((item, index) => {
    const path = `data.workoutTemplateSets[${index}]`;
    if (!isRecord(item)) {
      return;
    }
    if (
      typeof item.templateExerciseId !== 'string' ||
      !templateExerciseIds.has(item.templateExerciseId)
    ) {
      pushIssue(
        issues,
        'ERR-BKP-004',
        `${path}.templateExerciseId`,
        'Exercício de modelo inexistente.',
      );
    }
    if (!isPositiveInt(item.setOrder)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.setOrder`, 'Ordem da série inválida.');
    }
    if (!isValidLoadValue(item.initialLoad)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.initialLoad`, 'Carga inicial inválida.');
    }
    if (!isValidRepsValue(item.initialReps)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.initialReps`, 'Repetições iniciais inválidas.');
    }
    if (!isOneOf(item.loadUnit, LOAD_UNITS)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.loadUnit`, 'Unidade inválida.');
    }
    if (!isValidIsoTimestamp(item.createdAt) || !isValidIsoTimestamp(item.updatedAt)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}`, 'Timestamps inválidos.');
    }
    if (!isNullableIso(item.deletedAt)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.deletedAt`, 'Timestamp inválido.');
    }
  });
  return ids;
}

function validateSessions(
  items: readonly unknown[],
  templateIds: Set<string>,
  issues: BackupValidationIssue[],
): Set<string> {
  const ids = collectUniqueIds(items, 'id', 'data.workoutSessions', issues);
  items.forEach((item, index) => {
    const path = `data.workoutSessions[${index}]`;
    if (!isRecord(item)) {
      return;
    }
    if (!isValidCivilDate(item.sessionDate)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.sessionDate`, 'Data civil inválida.');
    }
    if (!isValidIsoTimestamp(item.startedAt)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.startedAt`, 'Timestamp de início inválido.');
    }
    if (!isValidLocalTime(item.localStartTime)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.localStartTime`, 'Horário local inválido.');
    }
    if (!isNullableIso(item.completedAt)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.completedAt`, 'Timestamp inválido.');
    }
    if (
      typeof item.timezoneOffsetMinutes !== 'number' ||
      !Number.isInteger(item.timezoneOffsetMinutes)
    ) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.timezoneOffsetMinutes`, 'Offset inválido.');
    }
    if (!isOneOf(item.status, WORKOUT_SESSION_STATUSES)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.status`, 'Status inválido.');
    }
    if (item.status === 'COMPLETED' && item.completedAt === null) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.completedAt`, 'Obrigatório quando COMPLETED.');
    }
    if (!isOneOf(item.creationType, SESSION_CREATION_TYPES)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.creationType`, 'Tipo de criação inválido.');
    }
    if (item.creationType === 'FREE') {
      if (item.sourceTemplateId !== null || item.sourceTemplateVersion !== null) {
        pushIssue(issues, 'ERR-BKP-004', path, 'Sessão livre não deve possuir modelo de origem.');
      }
    } else if (item.creationType === 'TEMPLATE_BASED') {
      if (typeof item.sourceTemplateId !== 'string' || !templateIds.has(item.sourceTemplateId)) {
        pushIssue(issues, 'ERR-BKP-004', `${path}.sourceTemplateId`, 'Modelo inexistente.');
      }
      if (!isPositiveInt(item.sourceTemplateVersion)) {
        pushIssue(issues, 'ERR-BKP-004', `${path}.sourceTemplateVersion`, 'Versão inválida.');
      }
    }
    if (!isNonEmptyString(item.workoutTitleSnapshot, 1, 100)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.workoutTitleSnapshot`, 'Título inválido.');
    }
    if (!isNullableString(item.notes, 500)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.notes`, 'Notas inválidas.');
    }
    if (!isValidIsoTimestamp(item.createdAt) || !isValidIsoTimestamp(item.updatedAt)) {
      pushIssue(issues, 'ERR-BKP-004', path, 'Timestamps inválidos.');
    }
    if (!isNullableIso(item.deletedAt)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.deletedAt`, 'Timestamp inválido.');
    }
  });
  return ids;
}

function validateSessionExercises(
  items: readonly unknown[],
  sessionIds: Set<string>,
  exerciseIds: Set<string>,
  templateExerciseIds: Set<string>,
  issues: BackupValidationIssue[],
): Set<string> {
  const ids = collectUniqueIds(items, 'id', 'data.sessionExercises', issues);
  items.forEach((item, index) => {
    const path = `data.sessionExercises[${index}]`;
    if (!isRecord(item)) {
      return;
    }
    if (typeof item.sessionId !== 'string' || !sessionIds.has(item.sessionId)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.sessionId`, 'Sessão inexistente.');
    }
    if (typeof item.exerciseId !== 'string' || !exerciseIds.has(item.exerciseId)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.exerciseId`, 'Exercício inexistente.');
    }
    if (
      item.sourceTemplateExerciseId !== null &&
      (typeof item.sourceTemplateExerciseId !== 'string' ||
        !templateExerciseIds.has(item.sourceTemplateExerciseId))
    ) {
      pushIssue(
        issues,
        'ERR-BKP-004',
        `${path}.sourceTemplateExerciseId`,
        'Exercício de modelo inexistente.',
      );
    }
    if (!isNonEmptyString(item.exerciseNameSnapshot, 2, 80)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.exerciseNameSnapshot`, 'Snapshot inválido.');
    }
    if (!isOneOf(item.loadModalitySnapshot, LOAD_MODALITIES)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.loadModalitySnapshot`, 'Modalidade inválida.');
    }
    if (!isPositiveInt(item.displayOrder)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.displayOrder`, 'Ordem inválida.');
    }
    if (!isValidIsoTimestamp(item.createdAt) || !isValidIsoTimestamp(item.updatedAt)) {
      pushIssue(issues, 'ERR-BKP-004', path, 'Timestamps inválidos.');
    }
    if (!isNullableIso(item.deletedAt)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.deletedAt`, 'Timestamp inválido.');
    }
  });
  return ids;
}

function validateSessionSets(
  items: readonly unknown[],
  sessionExerciseIds: Set<string>,
  templateSetIds: Set<string>,
  issues: BackupValidationIssue[],
): Set<string> {
  const ids = collectUniqueIds(items, 'id', 'data.sessionSets', issues);
  items.forEach((item, index) => {
    const path = `data.sessionSets[${index}]`;
    if (!isRecord(item)) {
      return;
    }
    if (
      typeof item.sessionExerciseId !== 'string' ||
      !sessionExerciseIds.has(item.sessionExerciseId)
    ) {
      pushIssue(
        issues,
        'ERR-BKP-004',
        `${path}.sessionExerciseId`,
        'Exercício da sessão inexistente.',
      );
    }
    if (!isPositiveInt(item.setNumber)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.setNumber`, 'Número da série inválido.');
    }
    if (item.plannedLoad !== null && !isValidLoadValue(item.plannedLoad)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.plannedLoad`, 'Carga planejada inválida.');
    }
    if (item.plannedReps !== null && !isValidRepsValue(item.plannedReps)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.plannedReps`, 'Reps planejadas inválidas.');
    }
    if (!isOneOf(item.plannedSource, PLANNED_SOURCES)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.plannedSource`, 'Origem planejada inválida.');
    }
    if (item.executedLoad !== null && !isValidLoadValue(item.executedLoad)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.executedLoad`, 'Carga executada inválida.');
    }
    if (item.executedReps !== null && !isValidRepsValue(item.executedReps)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.executedReps`, 'Reps executadas inválidas.');
    }
    if (!isOneOf(item.loadUnit, LOAD_UNITS)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.loadUnit`, 'Unidade inválida.');
    }
    if (
      item.sourceTemplateSetId !== null &&
      (typeof item.sourceTemplateSetId !== 'string' ||
        !templateSetIds.has(item.sourceTemplateSetId))
    ) {
      pushIssue(
        issues,
        'ERR-BKP-004',
        `${path}.sourceTemplateSetId`,
        'Série de modelo inexistente.',
      );
    }
    if (!isOneOf(item.completionStatus, SET_COMPLETION_STATUSES)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.completionStatus`, 'Status inválido.');
    }
    if (!isNullableIso(item.completedAt)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.completedAt`, 'Timestamp inválido.');
    }
    if (
      item.completionStatus === 'COMPLETED' &&
      (item.executedLoad === null || item.executedReps === null || item.completedAt === null)
    ) {
      pushIssue(
        issues,
        'ERR-BKP-004',
        path,
        'Série COMPLETED exige carga, repetições e timestamp executados.',
      );
    }
    if (!isValidIsoTimestamp(item.createdAt) || !isValidIsoTimestamp(item.updatedAt)) {
      pushIssue(issues, 'ERR-BKP-004', path, 'Timestamps inválidos.');
    }
    if (!isNullableIso(item.deletedAt)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.deletedAt`, 'Timestamp inválido.');
    }
  });
  return ids;
}

function validateLatestReferences(
  items: readonly unknown[],
  templateSetIds: Set<string>,
  sessionIds: Set<string>,
  sessionSetIds: Set<string>,
  issues: BackupValidationIssue[],
): void {
  collectUniqueIds(items, 'templateSetId', 'data.templateSetLatestReferences', issues);
  items.forEach((item, index) => {
    const path = `data.templateSetLatestReferences[${index}]`;
    if (!isRecord(item)) {
      return;
    }
    if (typeof item.templateSetId !== 'string' || !templateSetIds.has(item.templateSetId)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.templateSetId`, 'Série de modelo inexistente.');
    }
    if (typeof item.sourceSessionId !== 'string' || !sessionIds.has(item.sourceSessionId)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.sourceSessionId`, 'Sessão inexistente.');
    }
    if (
      typeof item.sourceSessionSetId !== 'string' ||
      !sessionSetIds.has(item.sourceSessionSetId)
    ) {
      pushIssue(
        issues,
        'ERR-BKP-004',
        `${path}.sourceSessionSetId`,
        'Série de sessão inexistente.',
      );
    }
    if (!isValidLoadValue(item.latestLoad) || !isValidRepsValue(item.latestReps)) {
      pushIssue(issues, 'ERR-BKP-004', path, 'Carga ou repetições inválidas.');
    }
    if (!isOneOf(item.loadUnit, LOAD_UNITS)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.loadUnit`, 'Unidade inválida.');
    }
    if (!isValidCivilDate(item.executionDate) || !isValidIsoTimestamp(item.executedAt)) {
      pushIssue(issues, 'ERR-BKP-004', path, 'Data/horário inválidos.');
    }
    if (!isValidIsoTimestamp(item.updatedAt)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.updatedAt`, 'Timestamp inválido.');
    }
  });
}

function validateWeeklySchedules(
  items: readonly unknown[],
  templateIds: Set<string>,
  issues: BackupValidationIssue[],
): void {
  collectUniqueIds(items, 'id', 'data.weeklySchedules', issues);
  items.forEach((item, index) => {
    const path = `data.weeklySchedules[${index}]`;
    if (!isRecord(item)) {
      return;
    }
    if (
      typeof item.dayOfWeek !== 'number' ||
      !Number.isInteger(item.dayOfWeek) ||
      item.dayOfWeek < 0 ||
      item.dayOfWeek > 6
    ) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.dayOfWeek`, 'Dia da semana inválido.');
    }
    if (!isOneOf(item.entryType, SCHEDULE_ENTRY_TYPES)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.entryType`, 'Tipo inválido.');
    }
    if (item.entryType === 'WORKOUT') {
      if (typeof item.templateId !== 'string' || !templateIds.has(item.templateId)) {
        pushIssue(issues, 'ERR-BKP-004', `${path}.templateId`, 'Modelo inexistente.');
      }
    } else if (item.templateId !== null) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.templateId`, 'REST exige templateId null.');
    }
    if (typeof item.isActive !== 'boolean') {
      pushIssue(issues, 'ERR-BKP-004', `${path}.isActive`, 'Deve ser booleano.');
    }
    if (!isPositiveInt(item.displayOrder)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.displayOrder`, 'Ordem inválida.');
    }
    if (!isValidIsoTimestamp(item.createdAt) || !isValidIsoTimestamp(item.updatedAt)) {
      pushIssue(issues, 'ERR-BKP-004', path, 'Timestamps inválidos.');
    }
    if (!isNullableIso(item.deletedAt)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.deletedAt`, 'Timestamp inválido.');
    }
  });
}

function validateCalendarOverrides(
  items: readonly unknown[],
  templateIds: Set<string>,
  issues: BackupValidationIssue[],
): void {
  collectUniqueIds(items, 'id', 'data.calendarDayOverrides', issues);
  items.forEach((item, index) => {
    const path = `data.calendarDayOverrides[${index}]`;
    if (!isRecord(item)) {
      return;
    }
    if (!isValidCivilDate(item.calendarDate)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.calendarDate`, 'Data civil inválida.');
    }
    if (!isOneOf(item.overrideType, CALENDAR_OVERRIDE_TYPES)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.overrideType`, 'Tipo inválido.');
    }
    if (item.overrideType === 'SCHEDULED_WORKOUT') {
      if (typeof item.templateId !== 'string' || !templateIds.has(item.templateId)) {
        pushIssue(issues, 'ERR-BKP-004', `${path}.templateId`, 'Modelo inexistente.');
      }
    } else if (item.templateId !== null) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.templateId`, 'REST_DAY exige templateId null.');
    }
    if (!isPositiveInt(item.displayOrder)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.displayOrder`, 'Ordem inválida.');
    }
    if (!isValidIsoTimestamp(item.createdAt) || !isValidIsoTimestamp(item.updatedAt)) {
      pushIssue(issues, 'ERR-BKP-004', path, 'Timestamps inválidos.');
    }
    if (!isNullableIso(item.deletedAt)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.deletedAt`, 'Timestamp inválido.');
    }
  });
}

function validateExerciseProgressionSettings(
  items: readonly unknown[],
  exerciseIds: Set<string>,
  issues: BackupValidationIssue[],
): void {
  collectUniqueIds(items, 'exerciseId', 'data.exerciseProgressionSettings', issues);
  items.forEach((item, index) => {
    const path = `data.exerciseProgressionSettings[${index}]`;
    if (!isRecord(item)) {
      return;
    }
    if (typeof item.exerciseId !== 'string' || !exerciseIds.has(item.exerciseId)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.exerciseId`, 'Exercício referenciado inexistente.');
    }
    if (
      typeof item.targetRepsMin !== 'number' ||
      !Number.isInteger(item.targetRepsMin) ||
      item.targetRepsMin < 1 ||
      item.targetRepsMin > 999
    ) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.targetRepsMin`, 'targetRepsMin inválido.');
    }
    if (
      typeof item.targetRepsMax !== 'number' ||
      !Number.isInteger(item.targetRepsMax) ||
      typeof item.targetRepsMin !== 'number' ||
      item.targetRepsMax < item.targetRepsMin ||
      item.targetRepsMax > 999
    ) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.targetRepsMax`, 'targetRepsMax inválido.');
    }
    if (
      typeof item.weightIncrement !== 'number' ||
      !Number.isFinite(item.weightIncrement) ||
      item.weightIncrement <= 0 ||
      item.weightIncrement > 100
    ) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.weightIncrement`, 'weightIncrement inválido.');
    }
    if (!isOneOf(item.loadUnit, LOAD_UNITS)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.loadUnit`, 'Unidade inválida.');
    }
    if (!isNullableString(item.dismissedSuggestionSignature, 256)) {
      pushIssue(
        issues,
        'ERR-BKP-004',
        `${path}.dismissedSuggestionSignature`,
        'Assinatura de descarte inválida.',
      );
    }
    if (!isNullableIso(item.dismissedAt)) {
      pushIssue(issues, 'ERR-BKP-004', `${path}.dismissedAt`, 'Timestamp inválido.');
    }
    if (!isValidIsoTimestamp(item.createdAt) || !isValidIsoTimestamp(item.updatedAt)) {
      pushIssue(issues, 'ERR-BKP-004', path, 'Timestamps inválidos.');
    }
  });
}

function buildTypedCollections(data: Record<string, unknown>): BackupCollections {
  const progressionSettings = Array.isArray(data.exerciseProgressionSettings)
    ? (data.exerciseProgressionSettings as readonly ExerciseProgressionSettings[])
    : [];
  return {
    exercises: data.exercises as readonly Exercise[],
    workoutTemplates: data.workoutTemplates as readonly WorkoutTemplate[],
    workoutTemplateExercises: data.workoutTemplateExercises as readonly WorkoutTemplateExercise[],
    workoutTemplateSets: data.workoutTemplateSets as readonly WorkoutTemplateSet[],
    templateSetLatestReferences:
      data.templateSetLatestReferences as readonly TemplateSetLatestReference[],
    workoutSessions: data.workoutSessions as readonly WorkoutSession[],
    sessionExercises: data.sessionExercises as readonly SessionExercise[],
    sessionSets: data.sessionSets as readonly SessionSet[],
    weeklySchedules: data.weeklySchedules as readonly WeeklySchedule[],
    calendarDayOverrides: data.calendarDayOverrides as readonly CalendarDayOverride[],
    exerciseProgressionSettings: progressionSettings,
  };
}

export function parseAndValidateBackupJson(rawJson: string): BackupValidationResult {
  const issues: BackupValidationIssue[] = [];
  let parsed: unknown;

  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      valid: false,
      issues: [{ code: 'ERR-BKP-001', path: '$', message: 'JSON malformado ou truncado.' }],
    };
  }

  if (!isRecord(parsed)) {
    return {
      valid: false,
      issues: [{ code: 'ERR-BKP-001', path: '$', message: 'A raiz do backup deve ser um objeto.' }],
    };
  }

  if (typeof parsed.app !== 'string' || !ACCEPTED_BACKUP_APP_IDS.includes(parsed.app)) {
    pushIssue(issues, 'ERR-BKP-002', 'app', `Esperado '${BACKUP_APP_ID}'.`);
  }

  const versionMatch =
    typeof parsed.backupVersion === 'string' ? SEMVER_PATTERN.exec(parsed.backupVersion) : null;
  if (!versionMatch) {
    pushIssue(issues, 'ERR-BKP-002', 'backupVersion', 'Versão semver inválida.');
  } else if (Number(versionMatch[1]) !== SUPPORTED_BACKUP_MAJOR_VERSION) {
    pushIssue(
      issues,
      'ERR-BKP-002',
      'backupVersion',
      `Versão principal incompatível (suportado: ${SUPPORTED_BACKUP_MAJOR_VERSION}.x).`,
    );
  }

  const schemaVersion = parsed.schemaVersion;
  if (
    typeof schemaVersion !== 'number' ||
    !SUPPORTED_BACKUP_SCHEMA_VERSIONS.includes(schemaVersion)
  ) {
    pushIssue(
      issues,
      'ERR-BKP-002',
      'schemaVersion',
      `schemaVersion incompatível (suportado: ${SUPPORTED_BACKUP_SCHEMA_VERSIONS.join(', ')}).`,
    );
  }

  if (issues.length > 0) {
    return { valid: false, issues };
  }

  if (!isValidIsoTimestamp(parsed.exportedAt)) {
    pushIssue(issues, 'ERR-BKP-001', 'exportedAt', 'Data de exportação inválida.');
  }
  if (!isRecord(parsed.counts)) {
    pushIssue(issues, 'ERR-BKP-003', 'counts', 'Bloco counts ausente ou inválido.');
  }
  if (typeof parsed.integrityHash !== 'string' || !/^[0-9a-f]{64}$/.test(parsed.integrityHash)) {
    pushIssue(issues, 'ERR-BKP-003', 'integrityHash', 'Hash SHA-256 inválido.');
  }
  if (!isRecord(parsed.data)) {
    pushIssue(issues, 'ERR-BKP-001', 'data', 'Bloco data ausente ou inválido.');
    return { valid: false, issues };
  }

  const expectedCollectionNames: readonly BackupCollectionName[] =
    schemaVersion === 1 ? BACKUP_V1_COLLECTION_NAMES : BACKUP_COLLECTION_NAMES;

  for (const name of expectedCollectionNames) {
    if (!Array.isArray(parsed.data[name])) {
      pushIssue(issues, 'ERR-BKP-004', `data.${name}`, 'Coleção deve ser um array.');
    }
  }
  if (
    schemaVersion === 1 &&
    parsed.data.exerciseProgressionSettings !== undefined &&
    !Array.isArray(parsed.data.exerciseProgressionSettings)
  ) {
    pushIssue(
      issues,
      'ERR-BKP-004',
      'data.exerciseProgressionSettings',
      'Coleção deve ser um array.',
    );
  }
  if (issues.length > 0) {
    return { valid: false, issues };
  }

  const dataRecord = parsed.data;
  const exerciseIds = validateExercises(dataRecord.exercises as readonly unknown[], issues);
  const templateIds = validateTemplates(dataRecord.workoutTemplates as readonly unknown[], issues);
  const templateExerciseIds = validateTemplateExercises(
    dataRecord.workoutTemplateExercises as readonly unknown[],
    templateIds,
    exerciseIds,
    issues,
  );
  const templateSetIds = validateTemplateSets(
    dataRecord.workoutTemplateSets as readonly unknown[],
    templateExerciseIds,
    issues,
  );
  const sessionIds = validateSessions(
    dataRecord.workoutSessions as readonly unknown[],
    templateIds,
    issues,
  );
  const sessionExerciseIds = validateSessionExercises(
    dataRecord.sessionExercises as readonly unknown[],
    sessionIds,
    exerciseIds,
    templateExerciseIds,
    issues,
  );
  const sessionSetIds = validateSessionSets(
    dataRecord.sessionSets as readonly unknown[],
    sessionExerciseIds,
    templateSetIds,
    issues,
  );
  validateLatestReferences(
    dataRecord.templateSetLatestReferences as readonly unknown[],
    templateSetIds,
    sessionIds,
    sessionSetIds,
    issues,
  );
  validateWeeklySchedules(dataRecord.weeklySchedules as readonly unknown[], templateIds, issues);
  validateCalendarOverrides(
    dataRecord.calendarDayOverrides as readonly unknown[],
    templateIds,
    issues,
  );
  if (Array.isArray(dataRecord.exerciseProgressionSettings)) {
    validateExerciseProgressionSettings(
      dataRecord.exerciseProgressionSettings as readonly unknown[],
      exerciseIds,
      issues,
    );
  }

  if (issues.length > 0) {
    return { valid: false, issues };
  }

  const typedData = buildTypedCollections(dataRecord);
  const expectedCounts = computeBackupCounts(typedData);
  const countsRecord = parsed.counts as Record<string, unknown>;
  for (const name of expectedCollectionNames) {
    if (countsRecord[name] !== expectedCounts[name]) {
      pushIssue(
        issues,
        'ERR-BKP-003',
        `counts.${name}`,
        `Contagem divergente: declarado ${String(countsRecord[name])}, real ${expectedCounts[name]}.`,
      );
    }
  }

  const expectedHash = computeBackupIntegrityHash(typedData, schemaVersion as number);
  if (parsed.integrityHash !== expectedHash) {
    pushIssue(issues, 'ERR-BKP-003', 'integrityHash', 'Hash SHA-256 divergente do conteúdo.');
  }

  if (issues.length > 0) {
    return { valid: false, issues };
  }

  const envelope: BackupEnvelope = {
    app: BACKUP_APP_ID,
    backupVersion: parsed.backupVersion as string,
    schemaVersion: schemaVersion as number,
    exportedAt: parsed.exportedAt as string,
    counts: expectedCounts,
    integrityHash: expectedHash,
    data: canonicalizeBackupData(typedData),
  };
  return { valid: true, envelope };
}
