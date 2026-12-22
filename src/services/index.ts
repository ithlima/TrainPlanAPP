export {
  GlobalErrorReporter,
  globalErrorReporter,
  installGlobalRuntimeErrorHandler,
} from './error/GlobalErrorReporter';
export type { ErrorListener, ErrorSource, ReportedErrorEntry } from './error/GlobalErrorReporter';
export { BackupService } from './backup/BackupService';
export {
  canonicalizeBackupData,
  computeBackupCounts,
  computeBackupIntegrityHash,
  parseAndValidateBackupJson,
} from './backup/BackupValidator';
export { WorkoutPersistenceService } from './persistence/WorkoutPersistenceService';
export type {
  ArchiveTemplateResult,
  CompleteSessionCheckInOptions,
  CompleteSessionCheckInResult,
  PendingSetsStrategy,
  SessionRectificationChanges,
  StartSessionFromTemplateInput,
} from './persistence/WorkoutPersistenceService';
export { ExerciseService } from './exercises/ExerciseService';
export {
  TemplateBuilderService,
  templateStructureToDraft,
} from './templates/TemplateBuilderService';
export type { SaveTemplateOptions, TemplateSaveResult } from './templates/TemplateBuilderService';
export { TemplateLibraryService } from './templates/TemplateLibraryService';
export { SessionReadModelService } from './sessions/SessionReadModelService';
export { WorkoutSessionService } from './sessions/WorkoutSessionService';
export type {
  SessionCheckInOutcome,
  SessionRectificationOutcome,
  StartFreeSessionInput,
  StartTemplateSessionInput,
} from './sessions/WorkoutSessionService';
export { CalendarService } from './calendar/CalendarService';
export { PerformanceAnalysisService } from './analytics/PerformanceAnalysisService';
export type { ExerciseAnalysisQueryOptions } from './analytics/PerformanceAnalysisService';
