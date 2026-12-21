import {
  buildDefaultFreeSessionTitle,
  calculateSessionMetrics,
  createAppError,
  resolveSessionDateAndTime,
} from '@/domain';
import type {
  HistoricalRectificationOptions,
  LoadRepsSnapshot,
  LoadUnit,
  ReferenceReconciliationReport,
  SessionExercise,
  SessionExerciseView,
  SessionExecutionView,
  SessionSet,
  SessionSetComparisonView,
  SessionSetExecutionInput,
  UnitOfWork,
  WorkoutSession,
  WorkoutSessionWithDetails,
  WorkoutTemplateWithStructure,
} from '@/domain';
import { collapseWhitespace, nowIsoTimestamp } from '@/utils';

import type {
  CompleteSessionCheckInOptions,
  SessionRectificationChanges,
  WorkoutPersistenceService,
} from '../persistence/WorkoutPersistenceService';

export interface StartFreeSessionInput {
  readonly id?: string;
  readonly title?: string;
  readonly sessionDate?: string;
  readonly notes?: string | null;
}

export interface StartTemplateSessionInput {
  readonly id?: string;
  readonly templateId: string;
  readonly sessionDate?: string;
  readonly notes?: string | null;
}

export interface SessionCheckInOutcome {
  readonly session: WorkoutSession;
  readonly reconciliation: ReferenceReconciliationReport;
  readonly view: SessionExecutionView;
  readonly restDayOverlap: boolean;
  readonly canSaveAsTemplate: boolean;
}

export interface SessionRectificationOutcome {
  readonly session: WorkoutSession;
  readonly reconciliation: ReferenceReconciliationReport;
  readonly view: SessionExecutionView;
}

/**
 * Orquestração dos Fluxos A (livre) e B (baseado em modelo), execução com auto-save,
 * interrupção, Check-in atômico idempotente (guarda single-flight), edição posterior
 * cronológica e promoção de treino livre para modelo. Zero SQL e zero `expo-sqlite`.
 */
export class WorkoutSessionService {
  private readonly inFlightCheckIns = new Map<string, Promise<SessionCheckInOutcome>>();

  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly persistence: WorkoutPersistenceService,
    private readonly clock: () => string = nowIsoTimestamp,
  ) {}

  /** Fluxo A — Adicionar novo treino (sessão livre independente, sem modelo). */
  async startFreeSession(input: StartFreeSessionInput = {}): Promise<SessionExecutionView> {
    const dt = resolveSessionDateAndTime(this.clock());
    const sessionDate = input.sessionDate ?? dt.sessionDate;
    const rawTitle = input.title ? collapseWhitespace(input.title) : '';
    const title = rawTitle.length > 0 ? rawTitle : buildDefaultFreeSessionTitle(sessionDate);

    const created = await this.unitOfWork.runInTransaction(async ({ repositories }) => {
      const active = await repositories.workoutSessions.findActiveInProgress();
      if (active) {
        throw createAppError('ERR-DOM-003');
      }
      return repositories.workoutSessions.create({
        id: input.id,
        creationType: 'FREE',
        sessionDate,
        startedAt: dt.startedAt,
        localStartTime: dt.localStartTime,
        timezoneOffsetMinutes: dt.timezoneOffsetMinutes,
        workoutTitleSnapshot: title,
        notes: input.notes ?? null,
      });
    });

    const view = await this.getSessionView(created.id);
    if (!view) {
      throw createAppError('ERR-INT-001', 'falha ao carregar sessão livre criada');
    }
    return view;
  }

  /** Fluxo B — Adicionar treino a partir de um modelo salvo (snapshot + referências). */
  async startSessionFromTemplate(input: StartTemplateSessionInput): Promise<SessionExecutionView> {
    const dt = resolveSessionDateAndTime(this.clock());
    const details = await this.persistence.createSessionFromTemplate({
      id: input.id,
      templateId: input.templateId,
      sessionDate: input.sessionDate ?? dt.sessionDate,
      startedAt: dt.startedAt,
      localStartTime: dt.localStartTime,
      timezoneOffsetMinutes: dt.timezoneOffsetMinutes,
      notes: input.notes ?? null,
    });
    return this.enrichSessionDetails(details);
  }

  async getSessionView(sessionId: string): Promise<SessionExecutionView | null> {
    const details =
      await this.unitOfWork.repositories.workoutSessions.findWithDetailsById(sessionId);
    if (!details) {
      return null;
    }
    return this.enrichSessionDetails(details);
  }

  async getActiveInProgressSessionView(): Promise<SessionExecutionView | null> {
    const active = await this.unitOfWork.repositories.workoutSessions.findActiveInProgress();
    if (!active) {
      return null;
    }
    return this.getSessionView(active.id);
  }

  async updateSessionHeader(
    sessionId: string,
    input: { readonly workoutTitleSnapshot?: string; readonly notes?: string | null },
  ): Promise<WorkoutSession> {
    return this.unitOfWork.repositories.workoutSessions.updateInProgress(sessionId, input);
  }

  async addExerciseToSession(
    sessionId: string,
    exerciseId: string,
    notes?: string | null,
  ): Promise<SessionExercise> {
    return this.unitOfWork.repositories.sessionExercises.add({
      sessionId,
      exerciseId,
      sourceTemplateExerciseId: null,
      notes: notes ?? null,
    });
  }

  async removeExerciseFromSession(sessionExerciseId: string): Promise<void> {
    await this.unitOfWork.repositories.sessionExercises.softDelete(sessionExerciseId);
  }

  async reorderSessionExercises(
    sessionId: string,
    orderedIds: readonly string[],
  ): Promise<SessionExercise[]> {
    return this.unitOfWork.repositories.sessionExercises.reorder(sessionId, orderedIds);
  }

  /**
   * Adiciona série extra exclusivamente à sessão atual (`source_template_set_id = NULL`,
   * `planned_source = 'NONE'`). Jamais altera a estrutura do modelo de origem.
   */
  async addExtraSet(
    sessionExerciseId: string,
    loadUnit: LoadUnit,
    notes?: string | null,
  ): Promise<SessionSet> {
    return this.unitOfWork.repositories.sessionSets.add({
      sessionExerciseId,
      plannedLoad: null,
      plannedReps: null,
      plannedSource: 'NONE',
      loadUnit,
      sourceTemplateSetId: null,
      notes: notes ?? null,
    });
  }

  async removeSet(sessionSetId: string): Promise<void> {
    await this.unitOfWork.repositories.sessionSets.softDelete(sessionSetId);
  }

  async reorderSets(
    sessionExerciseId: string,
    orderedIds: readonly string[],
  ): Promise<SessionSet[]> {
    return this.unitOfWork.repositories.sessionSets.reorder(sessionExerciseId, orderedIds);
  }

  /** Auto-save de execução por série: nunca altera `planned_*` nem referências antes do Check-in. */
  async saveSetExecution(
    sessionSetId: string,
    input: SessionSetExecutionInput,
  ): Promise<SessionSet> {
    return this.unitOfWork.repositories.sessionSets.updateExecution(sessionSetId, input);
  }

  /** Marca sessão como `INTERRUPTED` sem atualizar referências de sessões concluídas. */
  async interruptSession(sessionId: string): Promise<WorkoutSession> {
    return this.unitOfWork.repositories.workoutSessions.markInterrupted(sessionId);
  }

  /**
   * Conclusão / Check-in atômico com guarda single-flight contra duplo toque simultâneo.
   */
  async completeCheckIn(
    sessionId: string,
    options: CompleteSessionCheckInOptions = {},
  ): Promise<SessionCheckInOutcome> {
    const existingFlight = this.inFlightCheckIns.get(sessionId);
    if (existingFlight) {
      return existingFlight;
    }

    const flight = (async (): Promise<SessionCheckInOutcome> => {
      const result = await this.persistence.completeSessionCheckIn(sessionId, options);
      const overrides = await this.unitOfWork.repositories.calendarDayOverrides.listByDateRange(
        result.session.sessionDate,
        result.session.sessionDate,
      );
      const restDayOverlap = overrides.some((item) => item.overrideType === 'REST_DAY');
      const view = await this.getSessionView(sessionId);
      if (!view) {
        throw createAppError('ERR-INT-001', 'falha ao carregar sessão após Check-in');
      }
      return {
        session: result.session,
        reconciliation: result.reconciliation,
        view,
        restDayOverlap,
        canSaveAsTemplate: result.session.creationType === 'FREE',
      };
    })();

    this.inFlightCheckIns.set(sessionId, flight);
    try {
      return await flight;
    } finally {
      this.inFlightCheckIns.delete(sessionId);
    }
  }

  /** Promove uma sessão livre (`FREE`) em novo modelo sem duplicar nem alterar a sessão original. */
  async saveFreeSessionAsTemplate(
    sessionId: string,
    title: string,
  ): Promise<WorkoutTemplateWithStructure> {
    return this.persistence.promoteFreeSessionToTemplate(sessionId, title);
  }

  /**
   * Edição posterior controlada de sessão concluída (`TX-07` + `TX-06`).
   * Recalcula referências usando a cronologia real de execução (`session_date`), nunca a data da edição.
   */
  async rectifyCompletedSession(
    sessionId: string,
    changes: SessionRectificationChanges,
    options: HistoricalRectificationOptions,
  ): Promise<SessionRectificationOutcome> {
    const result = await this.persistence.rectifyCompletedSession(sessionId, changes, options);
    const view = await this.getSessionView(sessionId);
    if (!view) {
      throw createAppError('ERR-INT-001', 'falha ao carregar sessão após retificação');
    }
    return {
      session: result.session,
      reconciliation: result.reconciliation,
      view,
    };
  }

  private async enrichSessionDetails(
    details: WorkoutSessionWithDetails,
  ): Promise<SessionExecutionView> {
    const exercises: SessionExerciseView[] = [];

    for (const entry of details.exercises) {
      const sets: SessionSetComparisonView[] = [];

      for (const set of entry.sets) {
        let initialPrescription: LoadRepsSnapshot | null = null;
        if (set.sourceTemplateSetId !== null) {
          const tplSet = await this.unitOfWork.repositories.workoutTemplateSets.findById(
            set.sourceTemplateSetId,
          );
          if (tplSet) {
            initialPrescription = {
              load: tplSet.initialLoad,
              reps: tplSet.initialReps,
              loadUnit: tplSet.loadUnit,
            };
          }
        }

        const previousReference: LoadRepsSnapshot | null =
          set.plannedSource === 'LATEST_REFERENCE' &&
          set.plannedLoad !== null &&
          set.plannedReps !== null
            ? {
                load: set.plannedLoad,
                reps: set.plannedReps,
                loadUnit: set.loadUnit,
              }
            : null;

        const isExtraSet =
          details.session.creationType === 'TEMPLATE_BASED' && set.sourceTemplateSetId === null;

        sets.push({
          set,
          initialPrescription,
          previousReference,
          isExtraSet,
        });
      }

      exercises.push({
        exercise: entry.exercise,
        sets,
      });
    }

    const metrics = calculateSessionMetrics(exercises);
    return {
      session: details.session,
      exercises,
      ...metrics,
    };
  }
}
