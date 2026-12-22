/**
 * Camada de Repositórios concretos sobre SQLite (`expo-sqlite`).
 */
export interface RepositoryDescriptor {
  readonly name: string;
  readonly storage: 'sqlite';
}

export { createRepositories, createSqliteUnitOfWork } from './createSqliteUnitOfWork';
export { SqliteBackupAuditLogRepository } from './SqliteBackupAuditLogRepository';
export { SqliteCalendarDayOverrideRepository } from './SqliteCalendarDayOverrideRepository';
export { SqliteDatabaseMaintenanceRepository } from './SqliteDatabaseMaintenanceRepository';
export { SqliteExerciseProgressionSettingsRepository } from './SqliteExerciseProgressionSettingsRepository';
export { SqliteExerciseRepository } from './SqliteExerciseRepository';
export { SqliteSessionExerciseRepository } from './SqliteSessionExerciseRepository';
export { SqliteSessionSetRepository } from './SqliteSessionSetRepository';
export { SqliteTemplateSetLatestReferenceRepository } from './SqliteTemplateSetLatestReferenceRepository';
export { SqliteWeeklyScheduleRepository } from './SqliteWeeklyScheduleRepository';
export { SqliteWorkoutSessionRepository } from './SqliteWorkoutSessionRepository';
export { SqliteWorkoutTemplateExerciseRepository } from './SqliteWorkoutTemplateExerciseRepository';
export { SqliteWorkoutTemplateRepository } from './SqliteWorkoutTemplateRepository';
export { SqliteWorkoutTemplateSetRepository } from './SqliteWorkoutTemplateSetRepository';
