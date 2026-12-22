import type {
  AtomicRunner,
  SqlExecutor,
  SqliteTransactionManager,
  TransactionalSqlExecutor,
} from '@/database';
import type { RepositoryRegistry, TransactionScope, UnitOfWork } from '@/domain';

import { DEFAULT_CLOCK } from './helpers';
import type { RepositoryClock } from './helpers';
import { SqliteBackupAuditLogRepository } from './SqliteBackupAuditLogRepository';
import { SqliteCalendarDayOverrideRepository } from './SqliteCalendarDayOverrideRepository';
import { SqliteDatabaseMaintenanceRepository } from './SqliteDatabaseMaintenanceRepository';
import { SqliteExerciseProgressionSettingsRepository } from './SqliteExerciseProgressionSettingsRepository';
import { SqliteExerciseRepository } from './SqliteExerciseRepository';
import { SqliteSessionExerciseRepository } from './SqliteSessionExerciseRepository';
import { SqliteSessionSetRepository } from './SqliteSessionSetRepository';
import { SqliteTemplateSetLatestReferenceRepository } from './SqliteTemplateSetLatestReferenceRepository';
import { SqliteWeeklyScheduleRepository } from './SqliteWeeklyScheduleRepository';
import { SqliteWorkoutSessionRepository } from './SqliteWorkoutSessionRepository';
import { SqliteWorkoutTemplateExerciseRepository } from './SqliteWorkoutTemplateExerciseRepository';
import { SqliteWorkoutTemplateRepository } from './SqliteWorkoutTemplateRepository';
import { SqliteWorkoutTemplateSetRepository } from './SqliteWorkoutTemplateSetRepository';

export function createRepositories(
  executor: SqlExecutor,
  atomic: AtomicRunner,
  clock: RepositoryClock = DEFAULT_CLOCK,
): RepositoryRegistry {
  const deps = { executor, atomic, clock };
  return {
    exercises: new SqliteExerciseRepository(deps),
    exerciseProgressionSettings: new SqliteExerciseProgressionSettingsRepository(deps),
    workoutTemplates: new SqliteWorkoutTemplateRepository(deps),
    workoutTemplateExercises: new SqliteWorkoutTemplateExerciseRepository(deps),
    workoutTemplateSets: new SqliteWorkoutTemplateSetRepository(deps),
    latestReferences: new SqliteTemplateSetLatestReferenceRepository(deps),
    weeklySchedules: new SqliteWeeklyScheduleRepository(deps),
    calendarDayOverrides: new SqliteCalendarDayOverrideRepository(deps),
    workoutSessions: new SqliteWorkoutSessionRepository(deps),
    sessionExercises: new SqliteSessionExerciseRepository(deps),
    sessionSets: new SqliteSessionSetRepository(deps),
    backupAuditLogs: new SqliteBackupAuditLogRepository(deps),
    maintenance: new SqliteDatabaseMaintenanceRepository(deps),
  };
}

function createScope(tx: TransactionalSqlExecutor, clock: RepositoryClock): TransactionScope {
  const nestedAtomic: AtomicRunner = <T>(work: (executor: SqlExecutor) => Promise<T>) =>
    tx.savepoint((innerTx) => work(innerTx));

  return {
    repositories: createRepositories(tx, nestedAtomic, clock),
    savepoint: <T>(work: (scope: TransactionScope) => Promise<T>) =>
      tx.savepoint((innerTx) => work(createScope(innerTx, clock))),
  };
}

export function createSqliteUnitOfWork(
  transactionManager: SqliteTransactionManager,
  clock: RepositoryClock = DEFAULT_CLOCK,
): UnitOfWork {
  return {
    repositories: createRepositories(
      transactionManager.executor,
      transactionManager.rootAtomic,
      clock,
    ),
    runInTransaction: <T>(work: (scope: TransactionScope) => Promise<T>) =>
      transactionManager.runInTransaction((tx) => work(createScope(tx, clock))),
  };
}
