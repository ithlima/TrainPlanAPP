/**
 * Contratos de repositórios e Unidade de Trabalho (Domínio).
 * Implementações concretas residem em src/repositories (SQLite). O domínio não conhece SQL.
 */
import type {
  CalendarDayOverride,
  CalendarOverrideType,
  BackupAuditLog,
  BackupOperationStatus,
  BackupOperationType,
  Exercise,
  ExerciseProgressionSettings,
  ExerciseStatus,
  LoadModality,
  LoadUnit,
  PlannedSource,
  ScheduleEntryType,
  SessionExercise,
  SessionSet,
  SetCompletionStatus,
  TemplateSetLatestReference,
  WeeklySchedule,
  WorkoutSession,
  WorkoutSessionStatus,
  WorkoutSessionWithDetails,
  WorkoutTemplate,
  WorkoutTemplateExercise,
  WorkoutTemplateSet,
  WorkoutTemplateStatus,
  WorkoutTemplateWithStructure,
} from '../entities/types';

/** Confirmação explícita exigida para mudanças estruturais em modelos não-rascunho (TX-02). */
export interface StructuralChangeOptions {
  readonly confirmStructuralChange: boolean;
  /** Quando `true`, evita múltiplos incrementos intermediários em uma edição composta (o serviço incrementa 1 vez ao final). */
  readonly skipVersionBump?: boolean;
}

/** Confirmação explícita exigida para retificação/exclusão de sessão concluída (TX-07). */
export interface HistoricalRectificationOptions {
  readonly confirmHistoricalRectification: boolean;
}

// ---------------------------------------------------------------------------
// Exercise
// ---------------------------------------------------------------------------
export interface NewExerciseInput {
  readonly id?: string;
  readonly name: string;
  readonly muscleGroup: string;
  readonly equipment: string;
  readonly loadModality: LoadModality;
  readonly defaultLoadUnit?: LoadUnit;
  readonly notes?: string | null;
}

export interface ExerciseUpdateInput {
  readonly name?: string;
  readonly muscleGroup?: string;
  readonly equipment?: string;
  readonly loadModality?: LoadModality;
  readonly defaultLoadUnit?: LoadUnit;
  readonly notes?: string | null;
}

export interface ExerciseSearchFilter {
  readonly query?: string;
  readonly status?: ExerciseStatus | 'ALL';
  readonly muscleGroup?: string;
  readonly equipment?: string;
}

export interface ExerciseRepository {
  create(input: NewExerciseInput): Promise<Exercise>;
  update(id: string, input: ExerciseUpdateInput): Promise<Exercise>;
  findById(id: string): Promise<Exercise | null>;
  findActiveByName(name: string): Promise<Exercise | null>;
  search(filter?: ExerciseSearchFilter): Promise<Exercise[]>;
  archive(id: string): Promise<Exercise>;
  unarchive(id: string): Promise<Exercise>;
  softDelete(id: string): Promise<void>;
  listAllRecords(): Promise<Exercise[]>;
  insertRecord(record: Exercise): Promise<void>;
}

// ---------------------------------------------------------------------------
// ExerciseProgressionSettings (MOD-08)
// ---------------------------------------------------------------------------
export interface UpsertExerciseProgressionSettingsInput {
  readonly exerciseId: string;
  readonly targetRepsMin: number;
  readonly targetRepsMax: number;
  readonly weightIncrement: number;
  readonly loadUnit: LoadUnit;
  readonly clearDismissal?: boolean;
}

export interface ExerciseProgressionSettingsRepository {
  findByExerciseId(exerciseId: string): Promise<ExerciseProgressionSettings | null>;
  upsert(input: UpsertExerciseProgressionSettingsInput): Promise<ExerciseProgressionSettings>;
  dismissSuggestion(
    exerciseId: string,
    signature: string,
    dismissedAt: string,
  ): Promise<ExerciseProgressionSettings>;
  clearDismissal(exerciseId: string): Promise<void>;
  listAllRecords(): Promise<ExerciseProgressionSettings[]>;
  insertRecord(record: ExerciseProgressionSettings): Promise<void>;
}

// ---------------------------------------------------------------------------
// WorkoutTemplate
// ---------------------------------------------------------------------------
export interface NewWorkoutTemplateInput {
  readonly id?: string;
  readonly title: string;
  readonly status?: 'DRAFT' | 'ACTIVE';
  readonly notes?: string | null;
  readonly createdFromSessionId?: string | null;
}

export interface WorkoutTemplateDetailsInput {
  readonly title?: string;
  readonly notes?: string | null;
}

export interface WorkoutTemplateSearchFilter {
  readonly query?: string;
  readonly status?: WorkoutTemplateStatus | 'ALL';
}

export interface WorkoutTemplateRepository {
  create(input: NewWorkoutTemplateInput): Promise<WorkoutTemplate>;
  findById(id: string): Promise<WorkoutTemplate | null>;
  findWithStructureById(id: string): Promise<WorkoutTemplateWithStructure | null>;
  search(filter?: WorkoutTemplateSearchFilter): Promise<WorkoutTemplate[]>;
  /** Edição não-estrutural: título e notas. Nunca altera `structural_version` nem referências. */
  updateDetails(id: string, input: WorkoutTemplateDetailsInput): Promise<WorkoutTemplate>;
  /** Publica um rascunho validando título, exercícios e séries (ERR-VAL-001 / ERR-VAL-005). */
  activate(id: string): Promise<WorkoutTemplate>;
  incrementStructuralVersion(
    id: string,
    options: StructuralChangeOptions,
  ): Promise<WorkoutTemplate>;
  archive(id: string): Promise<WorkoutTemplate>;
  unarchive(id: string): Promise<WorkoutTemplate>;
  /** Descarte lógico permitido apenas para rascunhos (`DRAFT`). */
  softDeleteDraft(id: string): Promise<void>;
  listAllRecords(): Promise<WorkoutTemplate[]>;
  insertRecord(record: WorkoutTemplate): Promise<void>;
}

// ---------------------------------------------------------------------------
// WorkoutTemplateExercise
// ---------------------------------------------------------------------------
export interface NewWorkoutTemplateExerciseInput {
  readonly id?: string;
  readonly templateId: string;
  readonly exerciseId: string;
  readonly notes?: string | null;
}

export interface WorkoutTemplateExerciseRepository {
  add(
    input: NewWorkoutTemplateExerciseInput,
    options: StructuralChangeOptions,
  ): Promise<WorkoutTemplateExercise>;
  findById(id: string): Promise<WorkoutTemplateExercise | null>;
  listByTemplate(templateId: string): Promise<WorkoutTemplateExercise[]>;
  updateNotes(id: string, notes: string | null): Promise<WorkoutTemplateExercise>;
  reorder(
    templateId: string,
    orderedIds: readonly string[],
    options: StructuralChangeOptions,
  ): Promise<WorkoutTemplateExercise[]>;
  /** Exclusão lógica do exercício e de suas séries; remove apenas as referências delas. */
  softDelete(id: string, options: StructuralChangeOptions): Promise<void>;
  listAllRecords(): Promise<WorkoutTemplateExercise[]>;
  insertRecord(record: WorkoutTemplateExercise): Promise<void>;
}

// ---------------------------------------------------------------------------
// WorkoutTemplateSet (prescrição inicial)
// ---------------------------------------------------------------------------
export interface NewWorkoutTemplateSetInput {
  readonly id?: string;
  readonly templateExerciseId: string;
  readonly initialLoad: number;
  readonly initialReps: number;
  readonly loadUnit?: LoadUnit;
}

export interface WorkoutTemplateSetPrescriptionInput {
  readonly initialLoad?: number;
  readonly initialReps?: number;
  readonly loadUnit?: LoadUnit;
}

export interface WorkoutTemplateSetRepository {
  add(
    input: NewWorkoutTemplateSetInput,
    options: StructuralChangeOptions,
  ): Promise<WorkoutTemplateSet>;
  findById(id: string): Promise<WorkoutTemplateSet | null>;
  listByTemplateExercise(templateExerciseId: string): Promise<WorkoutTemplateSet[]>;
  /** Edição explícita da prescrição inicial pelo usuário (não estrutural). */
  updatePrescription(
    id: string,
    input: WorkoutTemplateSetPrescriptionInput,
  ): Promise<WorkoutTemplateSet>;
  reorder(
    templateExerciseId: string,
    orderedIds: readonly string[],
    options: StructuralChangeOptions,
  ): Promise<WorkoutTemplateSet[]>;
  softDelete(id: string, options: StructuralChangeOptions): Promise<void>;
  listAllRecords(): Promise<WorkoutTemplateSet[]>;
  insertRecord(record: WorkoutTemplateSet): Promise<void>;
}

// ---------------------------------------------------------------------------
// TemplateSetLatestReference (projeção derivada — escrita exclusiva via TX-06)
// ---------------------------------------------------------------------------
export interface ReferenceReconciliationReport {
  readonly upserted: number;
  readonly removed: number;
}

export interface TemplateSetLatestReferenceRepository {
  findByTemplateSetId(templateSetId: string): Promise<TemplateSetLatestReference | null>;
  listByTemplate(templateId: string): Promise<TemplateSetLatestReference[]>;
  /** TX-06: recalcula a referência pela sessão concluída cronologicamente mais recente. */
  reconcileForTemplateSets(
    templateSetIds: readonly string[],
  ): Promise<ReferenceReconciliationReport>;
  /** Reconstrução global determinística (pós-importação/diagnóstico). */
  rebuildAll(): Promise<ReferenceReconciliationReport>;
  listAllRecords(): Promise<TemplateSetLatestReference[]>;
}

// ---------------------------------------------------------------------------
// WeeklySchedule / CalendarDayOverride
// ---------------------------------------------------------------------------
export interface NewWeeklyScheduleInput {
  readonly id?: string;
  readonly dayOfWeek: number;
  readonly entryType: ScheduleEntryType;
  readonly templateId?: string | null;
  readonly displayOrder?: number;
  readonly notes?: string | null;
}

export interface WeeklyScheduleUpdateInput {
  readonly isActive?: boolean;
  readonly displayOrder?: number;
  readonly notes?: string | null;
}

export interface WeeklyScheduleRepository {
  create(input: NewWeeklyScheduleInput): Promise<WeeklySchedule>;
  findById(id: string): Promise<WeeklySchedule | null>;
  update(id: string, input: WeeklyScheduleUpdateInput): Promise<WeeklySchedule>;
  listByDay(dayOfWeek: number, onlyActive?: boolean): Promise<WeeklySchedule[]>;
  listActive(): Promise<WeeklySchedule[]>;
  deactivateByTemplate(templateId: string): Promise<number>;
  softDelete(id: string): Promise<void>;
  listAllRecords(): Promise<WeeklySchedule[]>;
  insertRecord(record: WeeklySchedule): Promise<void>;
}

export interface NewCalendarDayOverrideInput {
  readonly id?: string;
  readonly calendarDate: string;
  readonly overrideType: CalendarOverrideType;
  readonly templateId?: string | null;
  readonly displayOrder?: number;
  readonly notes?: string | null;
}

export interface CalendarDayOverrideRepository {
  create(input: NewCalendarDayOverrideInput): Promise<CalendarDayOverride>;
  listByDateRange(fromDate: string, toDate: string): Promise<CalendarDayOverride[]>;
  softDelete(id: string): Promise<void>;
  softDeleteFutureByTemplate(templateId: string, todayLocalDate: string): Promise<number>;
  listAllRecords(): Promise<CalendarDayOverride[]>;
  insertRecord(record: CalendarDayOverride): Promise<void>;
}

// ---------------------------------------------------------------------------
// WorkoutSession
// ---------------------------------------------------------------------------
interface NewWorkoutSessionBase {
  readonly id?: string;
  readonly sessionDate: string;
  readonly startedAt: string;
  readonly localStartTime: string;
  readonly timezoneOffsetMinutes: number;
  readonly workoutTitleSnapshot: string;
  readonly notes?: string | null;
}

export interface NewFreeWorkoutSessionInput extends NewWorkoutSessionBase {
  readonly creationType: 'FREE';
}

export interface NewTemplateBasedWorkoutSessionInput extends NewWorkoutSessionBase {
  readonly creationType: 'TEMPLATE_BASED';
  readonly sourceTemplateId: string;
  readonly sourceTemplateVersion: number;
}

export type NewWorkoutSessionInput =
  NewFreeWorkoutSessionInput | NewTemplateBasedWorkoutSessionInput;

export interface WorkoutSessionInProgressUpdate {
  readonly workoutTitleSnapshot?: string;
  readonly notes?: string | null;
}

export interface WorkoutSessionRectificationInput {
  readonly sessionDate?: string;
  readonly workoutTitleSnapshot?: string;
  readonly notes?: string | null;
}

export interface WorkoutSessionListFilter {
  readonly fromDate?: string;
  readonly toDate?: string;
  readonly statuses?: readonly WorkoutSessionStatus[];
}

export interface WorkoutSessionRepository {
  create(input: NewWorkoutSessionInput): Promise<WorkoutSession>;
  findById(id: string): Promise<WorkoutSession | null>;
  findWithDetailsById(id: string): Promise<WorkoutSessionWithDetails | null>;
  findActiveInProgress(): Promise<WorkoutSession | null>;
  list(filter?: WorkoutSessionListFilter): Promise<WorkoutSession[]>;
  updateInProgress(id: string, input: WorkoutSessionInProgressUpdate): Promise<WorkoutSession>;
  markCompleted(id: string, completedAt: string): Promise<WorkoutSession>;
  markInterrupted(id: string): Promise<WorkoutSession>;
  rectifyCompletedSession(
    id: string,
    input: WorkoutSessionRectificationInput,
    options: HistoricalRectificationOptions,
  ): Promise<WorkoutSession>;
  softDelete(id: string, options: HistoricalRectificationOptions): Promise<void>;
  listAllRecords(): Promise<WorkoutSession[]>;
  insertRecord(record: WorkoutSession): Promise<void>;
}

// ---------------------------------------------------------------------------
// SessionExercise
// ---------------------------------------------------------------------------
export interface SessionExerciseSnapshotInput {
  readonly exerciseNameSnapshot: string;
  readonly muscleGroupSnapshot: string;
  readonly equipmentSnapshot: string;
  readonly loadModalitySnapshot: LoadModality;
}

export interface NewSessionExerciseInput {
  readonly id?: string;
  readonly sessionId: string;
  readonly exerciseId: string;
  readonly sourceTemplateExerciseId?: string | null;
  /** Quando omitido, a fotografia é lida do catálogo atual de exercícios. */
  readonly snapshot?: SessionExerciseSnapshotInput;
  readonly notes?: string | null;
}

export interface SessionExerciseRepository {
  add(input: NewSessionExerciseInput): Promise<SessionExercise>;
  findById(id: string): Promise<SessionExercise | null>;
  listBySession(sessionId: string): Promise<SessionExercise[]>;
  updateNotes(id: string, notes: string | null): Promise<SessionExercise>;
  reorder(sessionId: string, orderedIds: readonly string[]): Promise<SessionExercise[]>;
  softDelete(id: string): Promise<void>;
  listAllRecords(): Promise<SessionExercise[]>;
  insertRecord(record: SessionExercise): Promise<void>;
}

// ---------------------------------------------------------------------------
// SessionSet (planejado ≠ executado)
// ---------------------------------------------------------------------------
export interface NewSessionSetInput {
  readonly id?: string;
  readonly sessionExerciseId: string;
  readonly plannedLoad?: number | null;
  readonly plannedReps?: number | null;
  readonly plannedSource?: PlannedSource;
  readonly loadUnit: LoadUnit;
  readonly sourceTemplateSetId?: string | null;
  readonly notes?: string | null;
}

/** Atualização de EXECUÇÃO: jamais altera `planned_*`. */
export interface SessionSetExecutionInput {
  readonly executedLoad?: number | null;
  readonly executedReps?: number | null;
  readonly loadUnit?: LoadUnit;
  readonly completionStatus?: SetCompletionStatus;
  readonly notes?: string | null;
}

export interface SessionSetRectificationInput {
  readonly executedLoad: number;
  readonly executedReps: number;
}

export interface SessionSetRepository {
  add(input: NewSessionSetInput): Promise<SessionSet>;
  findById(id: string): Promise<SessionSet | null>;
  listBySessionExercise(sessionExerciseId: string): Promise<SessionSet[]>;
  listBySession(sessionId: string): Promise<SessionSet[]>;
  updateExecution(id: string, input: SessionSetExecutionInput): Promise<SessionSet>;
  reorder(sessionExerciseId: string, orderedIds: readonly string[]): Promise<SessionSet[]>;
  softDelete(id: string): Promise<void>;
  /** Check-in `MARK_ALL_COMPLETED`: copia planejado para executado somente quando executado é nulo. */
  completePendingSets(sessionId: string, completedAt: string): Promise<number>;
  /** Check-in `SKIP_PENDING`: marca pendentes como `SKIPPED`. */
  skipPendingSets(sessionId: string): Promise<number>;
  rectifyExecution(
    id: string,
    input: SessionSetRectificationInput,
    options: HistoricalRectificationOptions,
  ): Promise<SessionSet>;
  listAllRecords(): Promise<SessionSet[]>;
  insertRecord(record: SessionSet): Promise<void>;
}

// ---------------------------------------------------------------------------
// BackupAuditLog e manutenção
// ---------------------------------------------------------------------------
export interface NewBackupAuditLogInput {
  readonly operationType: BackupOperationType;
  readonly backupVersion: string | null;
  readonly schemaVersion: number;
  readonly integrityHash: string | null;
  readonly recordsSummary: Readonly<Record<string, unknown>>;
  readonly status: BackupOperationStatus;
  readonly errorCode: string | null;
}

export interface BackupAuditLogRepository {
  record(input: NewBackupAuditLogInput): Promise<BackupAuditLog>;
  listRecent(limit?: number): Promise<BackupAuditLog[]>;
}

export interface DatabaseMaintenanceRepository {
  /** `PRAGMA quick_check` — lança ERR-INT-QUICK-CHECK se o banco estiver corrompido. */
  assertQuickCheck(): Promise<void>;
  /** `PRAGMA foreign_key_check` — lança ERR-INT-FK-CHECK se houver violação. */
  assertForeignKeys(): Promise<void>;
  getSchemaVersion(): Promise<number>;
  /** Remoção física de dados de negócio — exclusiva da restauração `REPLACE` confirmada. */
  purgeBusinessDataForReplace(): Promise<void>;
}

// ---------------------------------------------------------------------------
// Registro de repositórios e Unidade de Trabalho
// ---------------------------------------------------------------------------
export interface RepositoryRegistry {
  readonly exercises: ExerciseRepository;
  readonly exerciseProgressionSettings: ExerciseProgressionSettingsRepository;
  readonly workoutTemplates: WorkoutTemplateRepository;
  readonly workoutTemplateExercises: WorkoutTemplateExerciseRepository;
  readonly workoutTemplateSets: WorkoutTemplateSetRepository;
  readonly latestReferences: TemplateSetLatestReferenceRepository;
  readonly weeklySchedules: WeeklyScheduleRepository;
  readonly calendarDayOverrides: CalendarDayOverrideRepository;
  readonly workoutSessions: WorkoutSessionRepository;
  readonly sessionExercises: SessionExerciseRepository;
  readonly sessionSets: SessionSetRepository;
  readonly backupAuditLogs: BackupAuditLogRepository;
  readonly maintenance: DatabaseMaintenanceRepository;
}

export interface TransactionScope {
  readonly repositories: RepositoryRegistry;
  /** Transação aninhada via SAVEPOINT: falha interna desfaz apenas o trecho aninhado. */
  savepoint<T>(work: (scope: TransactionScope) => Promise<T>): Promise<T>;
}

export interface UnitOfWork {
  /** Repositórios fora de transação explícita (operações compostas são atômicas internamente). */
  readonly repositories: RepositoryRegistry;
  /** Executa o trabalho em `BEGIN IMMEDIATE ... COMMIT`, com `ROLLBACK` integral em falha. */
  runInTransaction<T>(work: (scope: TransactionScope) => Promise<T>): Promise<T>;
}
