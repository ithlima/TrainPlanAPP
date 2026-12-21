/**
 * Composition Root do AcadMarjor (`ADR-0006`).
 * Único módulo que conecta `Database` → `Repositories` → `Application Services`.
 */
import { initializeDatabase } from '@/database';
import type { UnitOfWork } from '@/domain';
import { createSqliteUnitOfWork } from '@/repositories';
import {
  BackupService,
  ExerciseService,
  SessionReadModelService,
  TemplateBuilderService,
  TemplateLibraryService,
  WorkoutPersistenceService,
  WorkoutSessionService,
} from '@/services';
import { nowIsoTimestamp } from '@/utils';

export interface AppServices {
  readonly unitOfWork: UnitOfWork;
  readonly exerciseService: ExerciseService;
  readonly templateBuilderService: TemplateBuilderService;
  readonly templateLibraryService: TemplateLibraryService;
  readonly workoutPersistenceService: WorkoutPersistenceService;
  readonly workoutSessionService: WorkoutSessionService;
  readonly sessionReadModelService: SessionReadModelService;
  readonly backupService: BackupService;
}

export function createAppServices(
  unitOfWork: UnitOfWork,
  clock: () => string = nowIsoTimestamp,
): AppServices {
  const workoutPersistenceService = new WorkoutPersistenceService(unitOfWork, clock);
  return {
    unitOfWork,
    exerciseService: new ExerciseService(unitOfWork),
    templateBuilderService: new TemplateBuilderService(unitOfWork),
    templateLibraryService: new TemplateLibraryService(unitOfWork, clock),
    workoutPersistenceService,
    workoutSessionService: new WorkoutSessionService(unitOfWork, workoutPersistenceService, clock),
    sessionReadModelService: new SessionReadModelService(unitOfWork, clock),
    backupService: new BackupService(unitOfWork, clock),
  };
}

export async function initializeAppServices(): Promise<AppServices> {
  const initialized = await initializeDatabase();
  const unitOfWork = createSqliteUnitOfWork(initialized.transactionManager);
  return createAppServices(unitOfWork);
}
