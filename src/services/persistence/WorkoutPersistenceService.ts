import { createAppError } from '@/domain';
import type {
  HistoricalRectificationOptions,
  ReferenceReconciliationReport,
  RepositoryRegistry,
  SessionSetRectificationInput,
  UnitOfWork,
  WorkoutSession,
  WorkoutSessionRectificationInput,
  WorkoutSessionWithDetails,
  WorkoutTemplateWithStructure,
} from '@/domain';
import { collapseWhitespace, nowIsoTimestamp } from '@/utils';

export type PendingSetsStrategy = 'MARK_ALL_COMPLETED' | 'SKIP_PENDING';

export interface StartSessionFromTemplateInput {
  readonly id?: string;
  readonly templateId: string;
  readonly sessionDate: string;
  readonly startedAt?: string;
  readonly localStartTime: string;
  readonly timezoneOffsetMinutes: number;
  readonly notes?: string | null;
}

export interface CompleteSessionCheckInOptions {
  readonly completedAt?: string;
  readonly pendingStrategy?: PendingSetsStrategy;
}

export interface CompleteSessionCheckInResult {
  readonly session: WorkoutSession;
  readonly reconciliation: ReferenceReconciliationReport;
}

export interface SessionRectificationChanges {
  readonly session?: WorkoutSessionRectificationInput;
  readonly sets?: readonly {
    readonly setId: string;
    readonly update: SessionSetRectificationInput;
  }[];
}

export interface ArchiveTemplateResult {
  readonly templateId: string;
  readonly deactivatedSchedules: number;
  readonly deletedFutureOverrides: number;
}

function collectTemplateSetIdsFromDetails(details: WorkoutSessionWithDetails): string[] {
  const ids = new Set<string>();
  for (const entry of details.exercises) {
    for (const set of entry.sets) {
      if (set.sourceTemplateSetId !== null) {
        ids.add(set.sourceTemplateSetId);
      }
    }
  }
  return Array.from(ids);
}

/**
 * Orquestração transacional das operações de treino (TX-03, TX-05, TX-06, TX-07, TX-08, TX-09).
 * Sem SQL inline e sem imports de `expo-sqlite`.
 */
export class WorkoutPersistenceService {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly clock: () => string = nowIsoTimestamp,
  ) {}

  /** TX-03: instancia sessão a partir de um modelo ATIVO com snapshot completo e separação planejado ≠ executado. */
  async createSessionFromTemplate(
    input: StartSessionFromTemplateInput,
  ): Promise<WorkoutSessionWithDetails> {
    return this.unitOfWork.runInTransaction(async ({ repositories }) => {
      const activeSession = await repositories.workoutSessions.findActiveInProgress();
      if (activeSession) {
        throw createAppError('ERR-DOM-003');
      }

      const structure = await repositories.workoutTemplates.findWithStructureById(input.templateId);
      if (!structure) {
        throw createAppError('ERR-DOM-NOT-FOUND', 'modelo de treino');
      }
      if (structure.template.status !== 'ACTIVE') {
        throw createAppError('ERR-DOM-INVALID-STATE', 'apenas modelos ativos podem iniciar sessão');
      }

      const startedAt = input.startedAt ?? this.clock();
      const session = await repositories.workoutSessions.create({
        id: input.id,
        creationType: 'TEMPLATE_BASED',
        sourceTemplateId: structure.template.id,
        sourceTemplateVersion: structure.template.structuralVersion,
        sessionDate: input.sessionDate,
        startedAt,
        localStartTime: input.localStartTime,
        timezoneOffsetMinutes: input.timezoneOffsetMinutes,
        workoutTitleSnapshot: structure.template.title,
        notes: input.notes ?? null,
      });

      for (const entry of structure.exercises) {
        const sessionExercise = await repositories.sessionExercises.add({
          sessionId: session.id,
          exerciseId: entry.exercise.exerciseId,
          sourceTemplateExerciseId: entry.exercise.id,
          snapshot: {
            exerciseNameSnapshot: entry.exercise.exerciseNameSnapshot,
            muscleGroupSnapshot: entry.exercise.muscleGroupSnapshot,
            equipmentSnapshot: entry.exercise.equipmentSnapshot,
            loadModalitySnapshot: entry.exercise.loadModalitySnapshot,
          },
        });

        for (const item of entry.sets) {
          const ref = item.latestReference;
          await repositories.sessionSets.add({
            sessionExerciseId: sessionExercise.id,
            plannedLoad: ref ? ref.latestLoad : item.set.initialLoad,
            plannedReps: ref ? ref.latestReps : item.set.initialReps,
            plannedSource: ref ? 'LATEST_REFERENCE' : 'INITIAL_PRESCRIPTION',
            loadUnit: ref ? ref.loadUnit : item.set.loadUnit,
            sourceTemplateSetId: item.set.id,
          });
        }
      }

      const details = await repositories.workoutSessions.findWithDetailsById(session.id);
      if (!details) {
        throw createAppError('ERR-INT-001', 'falha ao carregar sessão recém-criada');
      }
      return details;
    });
  }

  /** TX-05 + TX-06: Check-in atômico com reconciliação cronológica das referências na mesma transação. */
  async completeSessionCheckIn(
    sessionId: string,
    options: CompleteSessionCheckInOptions = {},
  ): Promise<CompleteSessionCheckInResult> {
    return this.unitOfWork.runInTransaction(async ({ repositories }) => {
      const current = await repositories.workoutSessions.findById(sessionId);
      if (!current || current.deletedAt !== null) {
        throw createAppError('ERR-DOM-NOT-FOUND', 'sessão');
      }
      if (current.status === 'COMPLETED') {
        throw createAppError('ERR-DOM-007');
      }
      if (current.status !== 'IN_PROGRESS') {
        throw createAppError('ERR-DOM-INVALID-STATE', 'sessão não está em andamento');
      }

      const completedAt = options.completedAt ?? this.clock();
      const sets = await repositories.sessionSets.listBySession(sessionId);
      const pendingSets = sets.filter((set) => set.completionStatus === 'PENDING');

      if (pendingSets.length > 0) {
        if (!options.pendingStrategy) {
          throw createAppError('ERR-DOM-005', `${pendingSets.length} série(s) pendente(s)`);
        }
        if (options.pendingStrategy === 'MARK_ALL_COMPLETED') {
          await repositories.sessionSets.completePendingSets(sessionId, completedAt);
        } else {
          await repositories.sessionSets.skipPendingSets(sessionId);
        }
      }

      const refreshedSets = await repositories.sessionSets.listBySession(sessionId);
      const validCompletedSets = refreshedSets.filter(
        (set) =>
          set.completionStatus === 'COMPLETED' &&
          set.executedLoad !== null &&
          set.executedReps !== null,
      );
      if (validCompletedSets.length === 0) {
        throw createAppError('ERR-DOM-004');
      }

      const session = await repositories.workoutSessions.markCompleted(sessionId, completedAt);
      const affectedTemplateSetIds =
        session.creationType === 'TEMPLATE_BASED'
          ? refreshedSets
              .map((set) => set.sourceTemplateSetId)
              .filter((id): id is string => id !== null)
          : [];

      const reconciliation =
        await repositories.latestReferences.reconcileForTemplateSets(affectedTemplateSetIds);

      return { session, reconciliation };
    });
  }

  /** TX-07 + TX-06: retificação explícita de sessão concluída recalculando referências sobre `before ∪ after`. */
  async rectifyCompletedSession(
    sessionId: string,
    changes: SessionRectificationChanges,
    options: HistoricalRectificationOptions,
  ): Promise<CompleteSessionCheckInResult> {
    if (options.confirmHistoricalRectification !== true) {
      throw createAppError('ERR-DOM-RECTIFICATION-CONFIRMATION');
    }

    return this.unitOfWork.runInTransaction(async ({ repositories }) => {
      const beforeDetails = await repositories.workoutSessions.findWithDetailsById(sessionId);
      if (!beforeDetails) {
        throw createAppError('ERR-DOM-NOT-FOUND', 'sessão');
      }
      const beforeIds = collectTemplateSetIdsFromDetails(beforeDetails);

      let updatedSession = beforeDetails.session;
      if (changes.session) {
        updatedSession = await repositories.workoutSessions.rectifyCompletedSession(
          sessionId,
          changes.session,
          options,
        );
      }

      if (changes.sets && changes.sets.length > 0) {
        const sessionSetIds = new Set<string>();
        for (const entry of beforeDetails.exercises) {
          for (const set of entry.sets) {
            sessionSetIds.add(set.id);
          }
        }
        for (const change of changes.sets) {
          if (!sessionSetIds.has(change.setId)) {
            throw createAppError('ERR-DOM-NOT-FOUND', 'série não pertence à sessão informada');
          }
          await repositories.sessionSets.rectifyExecution(change.setId, change.update, options);
        }
      }

      const afterDetails = await repositories.workoutSessions.findWithDetailsById(sessionId);
      const afterIds = afterDetails ? collectTemplateSetIdsFromDetails(afterDetails) : [];
      const unionIds = Array.from(new Set([...beforeIds, ...afterIds]));

      const reconciliation = await repositories.latestReferences.reconcileForTemplateSets(unionIds);
      return { session: updatedSession, reconciliation };
    });
  }

  /** TX-07 + TX-06: exclusão lógica de sessão recalculando referências se ela estava `COMPLETED`. */
  async softDeleteSession(
    sessionId: string,
    options: HistoricalRectificationOptions,
  ): Promise<ReferenceReconciliationReport> {
    return this.unitOfWork.runInTransaction(async ({ repositories }) => {
      const details = await repositories.workoutSessions.findWithDetailsById(sessionId);
      if (!details) {
        throw createAppError('ERR-DOM-NOT-FOUND', 'sessão');
      }
      const affectedIds =
        details.session.status === 'COMPLETED' ? collectTemplateSetIdsFromDetails(details) : [];

      await repositories.workoutSessions.softDelete(sessionId, options);

      if (affectedIds.length === 0) {
        return { upserted: 0, removed: 0 };
      }
      return repositories.latestReferences.reconcileForTemplateSets(affectedIds);
    });
  }

  /** TX-08: promove sessão `FREE` em novo `WorkoutTemplate` usando valores executados como `initial_*`. */
  async promoteFreeSessionToTemplate(
    sessionId: string,
    title: string,
  ): Promise<WorkoutTemplateWithStructure> {
    const cleanedTitle = collapseWhitespace(title);
    if (cleanedTitle.length < 2) {
      throw createAppError('ERR-VAL-001');
    }

    return this.unitOfWork.runInTransaction(async ({ repositories }) => {
      const details = await repositories.workoutSessions.findWithDetailsById(sessionId);
      if (!details) {
        throw createAppError('ERR-DOM-NOT-FOUND', 'sessão');
      }
      if (details.session.creationType !== 'FREE') {
        throw createAppError(
          'ERR-DOM-INVALID-STATE',
          'apenas sessões livres podem ser salvas como novo modelo',
        );
      }

      const eligibleExercises = details.exercises
        .map((entry) => ({
          exercise: entry.exercise,
          completedSets: entry.sets.filter(
            (set) =>
              set.completionStatus === 'COMPLETED' &&
              set.executedLoad !== null &&
              set.executedReps !== null,
          ),
        }))
        .filter((entry) => entry.completedSets.length > 0);

      if (eligibleExercises.length === 0) {
        throw createAppError('ERR-VAL-005', 'a sessão livre não possui séries concluídas');
      }

      const template = await repositories.workoutTemplates.create({
        title: cleanedTitle,
        status: 'DRAFT',
        createdFromSessionId: details.session.id,
        notes: details.session.notes,
      });

      const confirm: { readonly confirmStructuralChange: true } = {
        confirmStructuralChange: true,
      };
      for (const entry of eligibleExercises) {
        const templateExercise = await repositories.workoutTemplateExercises.add(
          {
            templateId: template.id,
            exerciseId: entry.exercise.exerciseId,
            notes: entry.exercise.notes,
          },
          confirm,
        );
        for (const set of entry.completedSets) {
          if (set.executedLoad === null || set.executedReps === null) {
            continue;
          }
          await repositories.workoutTemplateSets.add(
            {
              templateExerciseId: templateExercise.id,
              initialLoad: set.executedLoad,
              initialReps: set.executedReps,
              loadUnit: set.loadUnit,
            },
            confirm,
          );
        }
      }

      await repositories.workoutTemplates.activate(template.id);
      const created = await repositories.workoutTemplates.findWithStructureById(template.id);
      if (!created) {
        throw createAppError('ERR-INT-001', 'falha ao carregar modelo promovido');
      }
      return created;
    });
  }

  /** TX-09: arquiva modelo, desativa regras semanais e remove exceções futuras preservando passado e sessões. */
  async archiveTemplateWithScheduleCleanup(
    templateId: string,
    todayLocalDate: string,
  ): Promise<ArchiveTemplateResult> {
    return this.unitOfWork.runInTransaction(
      async ({ repositories }: { repositories: RepositoryRegistry }) => {
        await repositories.workoutTemplates.archive(templateId);
        const deactivatedSchedules =
          await repositories.weeklySchedules.deactivateByTemplate(templateId);
        const deletedFutureOverrides =
          await repositories.calendarDayOverrides.softDeleteFutureByTemplate(
            templateId,
            todayLocalDate,
          );
        return { templateId, deactivatedSchedules, deletedFutureOverrides };
      },
    );
  }
}
