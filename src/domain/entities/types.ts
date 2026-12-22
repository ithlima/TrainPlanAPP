/**
 * Entidades persistentes do AcadMarjor (1:1 com docs/DATA_DICTIONARY.md).
 * Tipos puros e imutáveis: nenhum import de React, Expo ou SQLite.
 */

export type LoadUnit = 'kg' | 'lb';
export type LoadModality =
  'EXTERNAL_TOTAL' | 'EXTERNAL_UNILATERAL' | 'BODYWEIGHT' | 'BODYWEIGHT_PLUS_LOAD' | 'ASSISTED';
export type ExerciseStatus = 'ACTIVE' | 'ARCHIVED';
export type WorkoutTemplateStatus = 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
export type WorkoutSessionStatus = 'IN_PROGRESS' | 'COMPLETED' | 'INTERRUPTED';
export type SessionCreationType = 'FREE' | 'TEMPLATE_BASED';
export type PlannedSource = 'INITIAL_PRESCRIPTION' | 'LATEST_REFERENCE' | 'NONE';
export type SetCompletionStatus = 'PENDING' | 'COMPLETED' | 'SKIPPED';
export type ScheduleEntryType = 'WORKOUT' | 'REST';
export type CalendarOverrideType = 'SCHEDULED_WORKOUT' | 'REST_DAY';
export type BackupOperationType = 'EXPORT_JSON' | 'EXPORT_CSV' | 'IMPORT_MERGE' | 'IMPORT_REPLACE';
export type BackupOperationStatus = 'SUCCESS' | 'REJECTED' | 'ROLLED_BACK';

export const LOAD_UNITS: readonly LoadUnit[] = ['kg', 'lb'];
export const LOAD_MODALITIES: readonly LoadModality[] = [
  'EXTERNAL_TOTAL',
  'EXTERNAL_UNILATERAL',
  'BODYWEIGHT',
  'BODYWEIGHT_PLUS_LOAD',
  'ASSISTED',
];
export const EXERCISE_STATUSES: readonly ExerciseStatus[] = ['ACTIVE', 'ARCHIVED'];
export const WORKOUT_TEMPLATE_STATUSES: readonly WorkoutTemplateStatus[] = [
  'DRAFT',
  'ACTIVE',
  'ARCHIVED',
];
export const WORKOUT_SESSION_STATUSES: readonly WorkoutSessionStatus[] = [
  'IN_PROGRESS',
  'COMPLETED',
  'INTERRUPTED',
];
export const SESSION_CREATION_TYPES: readonly SessionCreationType[] = ['FREE', 'TEMPLATE_BASED'];
export const PLANNED_SOURCES: readonly PlannedSource[] = [
  'INITIAL_PRESCRIPTION',
  'LATEST_REFERENCE',
  'NONE',
];
export const SET_COMPLETION_STATUSES: readonly SetCompletionStatus[] = [
  'PENDING',
  'COMPLETED',
  'SKIPPED',
];
export const SCHEDULE_ENTRY_TYPES: readonly ScheduleEntryType[] = ['WORKOUT', 'REST'];
export const CALENDAR_OVERRIDE_TYPES: readonly CalendarOverrideType[] = [
  'SCHEDULED_WORKOUT',
  'REST_DAY',
];

/** 3.1 `exercises` */
export interface Exercise {
  readonly id: string;
  readonly name: string;
  readonly normalizedName: string;
  readonly muscleGroup: string;
  readonly equipment: string;
  readonly loadModality: LoadModality;
  readonly defaultLoadUnit: LoadUnit;
  readonly status: ExerciseStatus;
  readonly notes: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly archivedAt: string | null;
  readonly deletedAt: string | null;
}

/** 3.2 `workout_templates` */
export interface WorkoutTemplate {
  readonly id: string;
  readonly title: string;
  readonly structuralVersion: number;
  readonly status: WorkoutTemplateStatus;
  readonly createdFromSessionId: string | null;
  readonly notes: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly archivedAt: string | null;
  readonly deletedAt: string | null;
}

/** 3.3 `workout_template_exercises` — ID estável + fotografia do exercício. */
export interface WorkoutTemplateExercise {
  readonly id: string;
  readonly templateId: string;
  readonly exerciseId: string;
  readonly exerciseNameSnapshot: string;
  readonly muscleGroupSnapshot: string;
  readonly equipmentSnapshot: string;
  readonly loadModalitySnapshot: LoadModality;
  readonly defaultUnitSnapshot: LoadUnit;
  readonly displayOrder: number;
  readonly notes: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly deletedAt: string | null;
}

/** 3.4 `workout_template_sets` — PRESCRIÇÃO INICIAL (nunca alterada pela referência). */
export interface WorkoutTemplateSet {
  readonly id: string;
  readonly templateExerciseId: string;
  readonly setOrder: number;
  readonly initialLoad: number;
  readonly initialReps: number;
  readonly loadUnit: LoadUnit;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly deletedAt: string | null;
}

/** 3.5 `template_set_latest_references` — ÚLTIMA REFERÊNCIA EXECUTADA (tabela separada). */
export interface TemplateSetLatestReference {
  readonly templateSetId: string;
  readonly latestLoad: number;
  readonly latestReps: number;
  readonly loadUnit: LoadUnit;
  readonly executionDate: string;
  readonly executedAt: string;
  readonly sourceSessionId: string;
  readonly sourceSessionSetId: string;
  readonly updatedAt: string;
}

/** 3.6 `weekly_schedules` */
export interface WeeklySchedule {
  readonly id: string;
  readonly dayOfWeek: number;
  readonly entryType: ScheduleEntryType;
  readonly templateId: string | null;
  readonly displayOrder: number;
  readonly isActive: boolean;
  readonly notes: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly deletedAt: string | null;
}

/** 3.7 `calendar_day_overrides` */
export interface CalendarDayOverride {
  readonly id: string;
  readonly calendarDate: string;
  readonly overrideType: CalendarOverrideType;
  readonly templateId: string | null;
  readonly displayOrder: number;
  readonly notes: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly deletedAt: string | null;
}

/** 3.8 `workout_sessions` — fotografia da sessão. */
export interface WorkoutSession {
  readonly id: string;
  readonly sessionDate: string;
  readonly startedAt: string;
  readonly localStartTime: string;
  readonly completedAt: string | null;
  readonly timezoneOffsetMinutes: number;
  readonly status: WorkoutSessionStatus;
  readonly creationType: SessionCreationType;
  readonly sourceTemplateId: string | null;
  readonly sourceTemplateVersion: number | null;
  readonly workoutTitleSnapshot: string;
  readonly notes: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly deletedAt: string | null;
}

/** 3.9 `session_exercises` — fotografia histórica do exercício. */
export interface SessionExercise {
  readonly id: string;
  readonly sessionId: string;
  readonly exerciseId: string;
  readonly sourceTemplateExerciseId: string | null;
  readonly exerciseNameSnapshot: string;
  readonly muscleGroupSnapshot: string;
  readonly equipmentSnapshot: string;
  readonly loadModalitySnapshot: LoadModality;
  readonly displayOrder: number;
  readonly notes: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly deletedAt: string | null;
}

/** 3.10 `session_sets` — PLANEJADO e EXECUTADO em campos explicitamente separados. */
export interface SessionSet {
  readonly id: string;
  readonly sessionExerciseId: string;
  readonly setNumber: number;
  readonly plannedLoad: number | null;
  readonly plannedReps: number | null;
  readonly plannedSource: PlannedSource;
  readonly executedLoad: number | null;
  readonly executedReps: number | null;
  readonly loadUnit: LoadUnit;
  readonly sourceTemplateSetId: string | null;
  readonly completionStatus: SetCompletionStatus;
  readonly completedAt: string | null;
  readonly notes: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly deletedAt: string | null;
}

/** 3.11 `backup_audit_logs` */
export interface BackupAuditLog {
  readonly id: string;
  readonly operationType: BackupOperationType;
  readonly backupVersion: string | null;
  readonly schemaVersion: number;
  readonly integrityHash: string | null;
  readonly recordsSummaryJson: string;
  readonly status: BackupOperationStatus;
  readonly errorCode: string | null;
  readonly createdAt: string;
}

/** 3.12 `schema_migrations` */
export interface SchemaMigrationRecord {
  readonly version: number;
  readonly name: string;
  readonly checksumSha256: string;
  readonly appliedAt: string;
  readonly executionTimeMs: number;
}

/** 3.13 `exercise_progression_settings` — faixa de repetições alvo, incremento e descarte (MOD-08). */
export interface ExerciseProgressionSettings {
  readonly exerciseId: string;
  readonly targetRepsMin: number;
  readonly targetRepsMax: number;
  readonly weightIncrement: number;
  readonly loadUnit: LoadUnit;
  readonly dismissedSuggestionSignature: string | null;
  readonly dismissedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/** Série do modelo com prescrição inicial e última referência mantidas SEPARADAS. */
export interface WorkoutTemplateSetWithReference {
  readonly set: WorkoutTemplateSet;
  readonly latestReference: TemplateSetLatestReference | null;
}

export interface WorkoutTemplateExerciseWithSets {
  readonly exercise: WorkoutTemplateExercise;
  readonly sets: readonly WorkoutTemplateSetWithReference[];
}

export interface WorkoutTemplateWithStructure {
  readonly template: WorkoutTemplate;
  readonly exercises: readonly WorkoutTemplateExerciseWithSets[];
}

export interface SessionExerciseWithSets {
  readonly exercise: SessionExercise;
  readonly sets: readonly SessionSet[];
}

export interface WorkoutSessionWithDetails {
  readonly session: WorkoutSession;
  readonly exercises: readonly SessionExerciseWithSets[];
}
