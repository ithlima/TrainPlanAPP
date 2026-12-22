import {
  buildExerciseChartSeries,
  calculatePersonalRecords,
  comparePeriods,
  compareTwoSessions,
  createAppError,
  createDefaultProgressionSettings,
  detectUnitsInRecords,
  evaluateExerciseProgression,
  filterRecordsByPeriod,
  normalizeSessionMetrics,
  resolveTargetUnit,
  sortSessionsChronologically,
  toLocalCivilDate,
  validateProgressionSettingsInput,
} from '@/domain';
import type {
  AnalyticsPeriod,
  AnalyticsUnitMode,
  ExerciseAnalyticsSummaryItem,
  ExercisePerformanceView,
  ExerciseProgressionSettings,
  ExerciseSessionRecord,
  NormalizedSessionMetrics,
  UnitOfWork,
  UpdateProgressionSettingsInput,
} from '@/domain';
import { nowIsoTimestamp } from '@/utils';

export interface ExerciseAnalysisQueryOptions {
  readonly period?: AnalyticsPeriod;
  readonly unitMode?: AnalyticsUnitMode;
  readonly compareSessionAId?: string;
  readonly compareSessionBId?: string;
  readonly referenceDate?: string;
}

/**
 * Serviço de aplicação para Análise de Desempenho e Progressão (MOD-08).
 * Consome exclusivamente sessões `COMPLETED` e séries `COMPLETED` (nunca metas planejadas
 * nem sessões `IN_PROGRESS`/`INTERRUPTED`).
 */
export class PerformanceAnalysisService {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly clock: () => string = nowIsoTimestamp,
  ) {}

  private async loadCompletedExerciseRecords(exerciseId: string): Promise<ExerciseSessionRecord[]> {
    const completedSessions = await this.unitOfWork.repositories.workoutSessions.list({
      statuses: ['COMPLETED'],
    });
    const records: ExerciseSessionRecord[] = [];

    for (const session of completedSessions) {
      const details = await this.unitOfWork.repositories.workoutSessions.findWithDetailsById(
        session.id,
      );
      if (!details) {
        continue;
      }

      const matchingSets = details.exercises
        .filter((entry) => entry.exercise.exerciseId === exerciseId)
        .flatMap((entry) => entry.sets)
        .filter(
          (set) =>
            set.completionStatus === 'COMPLETED' &&
            set.executedLoad !== null &&
            set.executedReps !== null,
        )
        .sort((a, b) => a.setNumber - b.setNumber);

      if (matchingSets.length === 0) {
        continue;
      }

      records.push({
        sessionId: session.id,
        sessionDate: session.sessionDate,
        completedAt: session.completedAt ?? session.startedAt,
        workoutTitleSnapshot: session.workoutTitleSnapshot,
        creationType: session.creationType,
        sourceTemplateId: session.sourceTemplateId,
        sets: matchingSets.map((set) => ({
          sessionSetId: set.id,
          setNumber: set.setNumber,
          executedLoad: set.executedLoad!,
          executedReps: set.executedReps!,
          loadUnit: set.loadUnit,
          completedAt: set.completedAt ?? session.completedAt ?? session.startedAt,
        })),
      });
    }

    return records.sort(
      (a, b) =>
        a.sessionDate.localeCompare(b.sessionDate) || a.completedAt.localeCompare(b.completedAt),
    );
  }

  async getExerciseAnalysis(
    exerciseId: string,
    options: ExerciseAnalysisQueryOptions = {},
  ): Promise<ExercisePerformanceView> {
    const exercise = await this.unitOfWork.repositories.exercises.findById(exerciseId);
    if (!exercise) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'exercício');
    }

    const now = this.clock();
    const savedSettings =
      await this.unitOfWork.repositories.exerciseProgressionSettings.findByExerciseId(exerciseId);
    const settings =
      savedSettings ?? createDefaultProgressionSettings(exerciseId, exercise.defaultLoadUnit, now);
    const isUsingDefaultSettings = savedSettings === null;

    const period: AnalyticsPeriod = options.period ?? 'ALL';
    const unitMode: AnalyticsUnitMode = options.unitMode ?? 'CONVERT_TO_DEFAULT';
    const activeUnit = resolveTargetUnit(settings.loadUnit, unitMode);
    const referenceDate = options.referenceDate ?? toLocalCivilDate(new Date(now));

    const allRawRecords = await this.loadCompletedExerciseRecords(exerciseId);
    const detectedUnits = detectUnitsInRecords(allRawRecords);
    const hasMixedUnits = detectedUnits.length > 1;

    const normalizeList = (
      rawList: readonly ExerciseSessionRecord[],
    ): NormalizedSessionMetrics[] => {
      const normalized: NormalizedSessionMetrics[] = [];
      for (const record of rawList) {
        if (unitMode === 'FILTER_DEFAULT_ONLY') {
          const sameUnitSets = record.sets.filter((set) => set.loadUnit === activeUnit);
          if (sameUnitSets.length === 0) {
            continue;
          }
          normalized.push(normalizeSessionMetrics({ ...record, sets: sameUnitSets }, activeUnit));
        } else {
          normalized.push(normalizeSessionMetrics(record, activeUnit));
        }
      }
      return sortSessionsChronologically(normalized);
    };

    const allTimeSessions = normalizeList(allRawRecords);
    const filteredRawRecords = filterRecordsByPeriod(allRawRecords, period, referenceDate);
    const filteredSessions = normalizeList(filteredRawRecords);

    const personalRecords = calculatePersonalRecords(filteredSessions, activeUnit);
    const periodComparison = comparePeriods(allTimeSessions, period, referenceDate, activeUnit);
    const chartSeries = buildExerciseChartSeries(filteredSessions, activeUnit);

    let sessionComparison = null;
    if (filteredSessions.length >= 2) {
      const defaultOlder = filteredSessions[filteredSessions.length - 2]!;
      const defaultNewer = filteredSessions[filteredSessions.length - 1]!;
      const selectedA = options.compareSessionAId
        ? filteredSessions.find((s) => s.sessionId === options.compareSessionAId)
        : undefined;
      const selectedB = options.compareSessionBId
        ? filteredSessions.find((s) => s.sessionId === options.compareSessionBId)
        : undefined;
      const older = selectedA ?? defaultOlder;
      const newer = selectedB ?? defaultNewer;
      if (older.sessionId !== newer.sessionId) {
        sessionComparison = compareTwoSessions(older, newer, activeUnit);
      }
    }

    const progression = evaluateExerciseProgression({
      exerciseId,
      records: allRawRecords,
      settings,
      unitMode,
    });

    return {
      exercise,
      settings,
      isUsingDefaultSettings,
      period,
      unitMode,
      activeUnit,
      detectedUnits,
      hasMixedUnits,
      totalCompletedSessionsAllTime: allRawRecords.length,
      filteredSessions,
      allTimeSessions,
      personalRecords,
      periodComparison,
      sessionComparison,
      chartSeries,
      progression,
    };
  }

  async updateProgressionSettings(
    exerciseId: string,
    input: UpdateProgressionSettingsInput,
  ): Promise<ExerciseProgressionSettings> {
    const exercise = await this.unitOfWork.repositories.exercises.findById(exerciseId);
    if (!exercise) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'exercício');
    }
    const validated = validateProgressionSettingsInput(input);
    return this.unitOfWork.repositories.exerciseProgressionSettings.upsert({
      exerciseId,
      ...validated,
      clearDismissal: true,
    });
  }

  async dismissCurrentSuggestion(
    exerciseId: string,
    signature: string,
  ): Promise<ExerciseProgressionSettings> {
    const exercise = await this.unitOfWork.repositories.exercises.findById(exerciseId);
    if (!exercise) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'exercício');
    }
    return this.unitOfWork.repositories.exerciseProgressionSettings.dismissSuggestion(
      exerciseId,
      signature,
      this.clock(),
    );
  }

  async restoreDismissedSuggestion(exerciseId: string): Promise<void> {
    await this.unitOfWork.repositories.exerciseProgressionSettings.clearDismissal(exerciseId);
  }

  async listExercisesAnalyticsOverview(query?: string): Promise<ExerciseAnalyticsSummaryItem[]> {
    const exercises = await this.unitOfWork.repositories.exercises.search({
      query,
      status: 'ALL',
    });

    const completedSessions = await this.unitOfWork.repositories.workoutSessions.list({
      statuses: ['COMPLETED'],
    });

    const statsByExerciseId = new Map<
      string,
      {
        sessionIds: Set<string>;
        lastSessionDate: string | null;
        bestLoad: number | null;
        bestLoadUnit: 'kg' | 'lb';
      }
    >();

    for (const session of completedSessions) {
      const details = await this.unitOfWork.repositories.workoutSessions.findWithDetailsById(
        session.id,
      );
      if (!details) {
        continue;
      }
      for (const entry of details.exercises) {
        const completedSets = entry.sets.filter(
          (set) =>
            set.completionStatus === 'COMPLETED' &&
            set.executedLoad !== null &&
            set.executedReps !== null,
        );
        if (completedSets.length === 0) {
          continue;
        }
        const exId = entry.exercise.exerciseId;
        const current = statsByExerciseId.get(exId) ?? {
          sessionIds: new Set<string>(),
          lastSessionDate: null,
          bestLoad: null,
          bestLoadUnit: completedSets[0]?.loadUnit ?? 'kg',
        };
        current.sessionIds.add(session.id);
        if (current.lastSessionDate === null || session.sessionDate > current.lastSessionDate) {
          current.lastSessionDate = session.sessionDate;
        }
        for (const set of completedSets) {
          const load = set.executedLoad ?? 0;
          if (current.bestLoad === null || load > current.bestLoad) {
            current.bestLoad = load;
            current.bestLoadUnit = set.loadUnit;
          }
        }
        statsByExerciseId.set(exId, current);
      }
    }

    const items: ExerciseAnalyticsSummaryItem[] = [];
    for (const exercise of exercises) {
      const stats = statsByExerciseId.get(exercise.id);
      if (exercise.status === 'ARCHIVED' && !stats) {
        continue;
      }
      items.push({
        exercise,
        completedSessionCount: stats?.sessionIds.size ?? 0,
        lastSessionDate: stats?.lastSessionDate ?? null,
        bestLoad: stats?.bestLoad ?? null,
        bestLoadUnit: stats?.bestLoadUnit ?? exercise.defaultLoadUnit,
      });
    }

    return items.sort(
      (a, b) =>
        b.completedSessionCount - a.completedSessionCount ||
        a.exercise.normalizedName.localeCompare(b.exercise.normalizedName),
    );
  }
}
