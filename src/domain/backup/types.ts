/**
 * Contrato do backup JSON versionado e da exportação CSV (Spec 009).
 */
import type {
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
} from '../entities/types';

export const BACKUP_APP_ID = 'EvoluSet';
export const LEGACY_BACKUP_APP_IDS: readonly string[] = ['AcadMarjor'];
export const ACCEPTED_BACKUP_APP_IDS: readonly string[] = [BACKUP_APP_ID, ...LEGACY_BACKUP_APP_IDS];
export const CURRENT_BACKUP_VERSION = '1.0.0';
export const CURRENT_SCHEMA_VERSION = 2;
export const SUPPORTED_BACKUP_MAJOR_VERSION = 1;
export const SUPPORTED_BACKUP_SCHEMA_VERSIONS: readonly number[] = [1, 2];

/** `MERGE` = Mesclar sem duplicar (padrão). `REPLACE` = Substituir dados atuais (destrutivo). */
export type BackupMode = 'MERGE' | 'REPLACE';

export interface BackupCollections {
  readonly exercises: readonly Exercise[];
  readonly workoutTemplates: readonly WorkoutTemplate[];
  readonly workoutTemplateExercises: readonly WorkoutTemplateExercise[];
  readonly workoutTemplateSets: readonly WorkoutTemplateSet[];
  readonly templateSetLatestReferences: readonly TemplateSetLatestReference[];
  readonly workoutSessions: readonly WorkoutSession[];
  readonly sessionExercises: readonly SessionExercise[];
  readonly sessionSets: readonly SessionSet[];
  readonly weeklySchedules: readonly WeeklySchedule[];
  readonly calendarDayOverrides: readonly CalendarDayOverride[];
  readonly exerciseProgressionSettings: readonly ExerciseProgressionSettings[];
}

export type BackupCollectionName = keyof BackupCollections;

export const BACKUP_COLLECTION_NAMES: readonly BackupCollectionName[] = [
  'exercises',
  'workoutTemplates',
  'workoutTemplateExercises',
  'workoutTemplateSets',
  'templateSetLatestReferences',
  'workoutSessions',
  'sessionExercises',
  'sessionSets',
  'weeklySchedules',
  'calendarDayOverrides',
  'exerciseProgressionSettings',
];

export const BACKUP_V1_COLLECTION_NAMES: readonly BackupCollectionName[] = [
  'exercises',
  'workoutTemplates',
  'workoutTemplateExercises',
  'workoutTemplateSets',
  'templateSetLatestReferences',
  'workoutSessions',
  'sessionExercises',
  'sessionSets',
  'weeklySchedules',
  'calendarDayOverrides',
];

export type BackupCounts = Readonly<Record<BackupCollectionName, number>>;

export interface BackupEnvelope {
  readonly app: typeof BACKUP_APP_ID;
  readonly backupVersion: string;
  readonly schemaVersion: number;
  readonly exportedAt: string;
  readonly counts: BackupCounts;
  readonly integrityHash: string;
  readonly data: BackupCollections;
}

export interface BackupValidationIssue {
  readonly code: 'ERR-BKP-001' | 'ERR-BKP-002' | 'ERR-BKP-003' | 'ERR-BKP-004';
  readonly path: string;
  readonly message: string;
}

export type BackupValidationResult =
  | { readonly valid: true; readonly envelope: BackupEnvelope }
  | { readonly valid: false; readonly issues: readonly BackupValidationIssue[] };

export interface BackupImportOptions {
  readonly mode: BackupMode;
  /** Obrigatório (`true`) para `REPLACE`; sem ele a importação é recusada antes de qualquer escrita. */
  readonly confirmDestructiveReplace?: boolean;
}

export interface BackupCollectionImportSummary {
  readonly inserted: number;
  readonly skippedExisting: number;
  readonly remapped: number;
}

export interface BackupImportReport {
  readonly mode: BackupMode;
  readonly backupVersion: string;
  readonly integrityHash: string;
  readonly collections: Readonly<Record<BackupCollectionName, BackupCollectionImportSummary>>;
  readonly duplicateSessionSignatures: number;
  readonly inProgressConvertedToInterrupted: number;
  readonly detachedTemplateLinks: number;
  readonly totalInserted: number;
  readonly totalSkipped: number;
  readonly latestReferencesRebuilt: number;
  /** `true` quando nenhum registro novo foi encontrado (ERR-BKP-006 informativo). */
  readonly nothingToImport: boolean;
}

export type CsvExportDataset =
  'session_sets_history' | 'exercises_catalog' | 'workout_templates_summary';

export interface CsvExportResult {
  readonly dataset: CsvExportDataset;
  readonly fileName: string;
  readonly mimeType: 'text/csv';
  readonly rowCount: number;
  readonly content: string;
}

export interface JsonBackupExportResult {
  readonly fileName: string;
  readonly mimeType: 'application/json';
  readonly envelope: BackupEnvelope;
  readonly content: string;
}
