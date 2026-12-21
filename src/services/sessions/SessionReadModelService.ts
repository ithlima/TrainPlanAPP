import type {
  CalendarDayStatus,
  DashboardIndicators,
  ExerciseProgressPoint,
  LoadUnit,
  SessionHistoryEntry,
  UnitOfWork,
  WorkoutSessionListFilter,
} from '@/domain';
import { calculateSetVolume, nowIsoTimestamp } from '@/utils';

function addDaysToCivilDate(civilDate: string, deltaDays: number): string {
  const parts = civilDate.split('-').map(Number);
  const year = parts[0] ?? 1970;
  const month = (parts[1] ?? 1) - 1;
  const day = parts[2] ?? 1;
  const date = new Date(year, month, day);
  date.setDate(date.getDate() + deltaDays);
  const y = String(date.getFullYear());
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDayOfWeekFromCivilDate(civilDate: string): number {
  const parts = civilDate.split('-').map(Number);
  return new Date(parts[0] ?? 1970, (parts[1] ?? 1) - 1, parts[2] ?? 1).getDay();
}

function currentLocalCivilDate(clock: () => string): string {
  const date = new Date(clock());
  return `${String(date.getFullYear())}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
}

/**
 * Projeções locais de leitura para Histórico, Gráficos, Calendário e Indicadores.
 * Consome exclusivamente sessões `COMPLETED` e séries `COMPLETED` para métricas/gráficos.
 */
export class SessionReadModelService {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly clock: () => string = nowIsoTimestamp,
  ) {}

  async listHistory(filter: WorkoutSessionListFilter = {}): Promise<SessionHistoryEntry[]> {
    const effectiveFilter: WorkoutSessionListFilter = {
      ...filter,
      statuses: filter.statuses ?? ['COMPLETED'],
    };
    const sessions = await this.unitOfWork.repositories.workoutSessions.list(effectiveFilter);
    const entries: SessionHistoryEntry[] = [];

    for (const session of sessions) {
      const details = await this.unitOfWork.repositories.workoutSessions.findWithDetailsById(
        session.id,
      );
      if (!details) {
        continue;
      }
      let completedSetCount = 0;
      let kgCents = 0;
      let lbCents = 0;

      for (const ex of details.exercises) {
        for (const set of ex.sets) {
          if (
            set.completionStatus === 'COMPLETED' &&
            set.executedLoad !== null &&
            set.executedReps !== null
          ) {
            completedSetCount += 1;
            const vol = Math.round(set.executedLoad * 100) * set.executedReps;
            if (set.loadUnit === 'kg') {
              kgCents += vol;
            } else {
              lbCents += vol;
            }
          }
        }
      }

      entries.push({
        session,
        exerciseCount: details.exercises.length,
        completedSetCount,
        volumeByUnit: { kg: kgCents / 100, lb: lbCents / 100 },
      });
    }

    return entries;
  }

  /**
   * Pontos cronológicos de evolução por exercício (exclusivamente `COMPLETED`).
   * Sessões `IN_PROGRESS` e `INTERRUPTED` nunca entram neste cálculo.
   */
  async getExerciseProgress(exerciseId: string): Promise<ExerciseProgressPoint[]> {
    const completedSessions = await this.unitOfWork.repositories.workoutSessions.list({
      statuses: ['COMPLETED'],
    });
    const points: ExerciseProgressPoint[] = [];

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
        );

      if (matchingSets.length === 0) {
        continue;
      }

      let maxLoad = 0;
      let totalReps = 0;
      let totalVolume = 0;
      const loadUnit: LoadUnit = matchingSets[0]?.loadUnit ?? 'kg';

      for (const set of matchingSets) {
        const load = set.executedLoad ?? 0;
        const reps = set.executedReps ?? 0;
        if (load > maxLoad) {
          maxLoad = load;
        }
        totalReps += reps;
        totalVolume += calculateSetVolume(load, reps);
      }

      points.push({
        sessionId: session.id,
        sessionDate: session.sessionDate,
        completedAt: session.completedAt ?? session.startedAt,
        maxLoad,
        totalReps,
        totalVolume: Math.round(totalVolume * 100) / 100,
        loadUnit,
        completedSetCount: matchingSets.length,
      });
    }

    return points.sort(
      (a, b) =>
        a.sessionDate.localeCompare(b.sessionDate) || a.completedAt.localeCompare(b.completedAt),
    );
  }

  /** Estado consolidado de um dia civil no calendário (`YYYY-MM-DD`). */
  async getCalendarDayStatus(civilDate: string): Promise<CalendarDayStatus> {
    const completedSessions = await this.unitOfWork.repositories.workoutSessions.list({
      fromDate: civilDate,
      toDate: civilDate,
      statuses: ['COMPLETED'],
    });
    const overrides = await this.unitOfWork.repositories.calendarDayOverrides.listByDateRange(
      civilDate,
      civilDate,
    );
    const weekly = await this.unitOfWork.repositories.weeklySchedules.listByDay(
      getDayOfWeekFromCivilDate(civilDate),
      true,
    );

    const hasRestOverride = overrides.some((item) => item.overrideType === 'REST_DAY');
    const hasWeeklyRest = weekly.some((item) => item.entryType === 'REST');
    const isRestDay = hasRestOverride || hasWeeklyRest;

    const scheduledIds = new Set<string>();
    for (const item of overrides) {
      if (item.overrideType === 'SCHEDULED_WORKOUT' && item.templateId !== null) {
        scheduledIds.add(item.templateId);
      }
    }
    for (const item of weekly) {
      if (item.entryType === 'WORKOUT' && item.templateId !== null) {
        scheduledIds.add(item.templateId);
      }
    }

    return {
      date: civilDate,
      completedSessions,
      hasCompletedWorkout: completedSessions.length > 0,
      isRestDay,
      hasRestDayOverlap: isRestDay && completedSessions.length > 0,
      scheduledTemplateIds: Array.from(scheduledIds),
    };
  }

  /** Indicadores consolidados do diário (somente sessões concluídas). */
  async getDashboardIndicators(referenceDate?: string): Promise<DashboardIndicators> {
    const today = referenceDate ?? currentLocalCivilDate(this.clock);
    const sevenDaysAgo = addDaysToCivilDate(today, -6);

    const history = await this.listHistory({ statuses: ['COMPLETED'] });
    const active = await this.unitOfWork.repositories.workoutSessions.findActiveInProgress();

    let completedLast7Days = 0;
    let totalCompletedSets = 0;
    let kgCents = 0;
    let lbCents = 0;
    let lastCompletedDate: string | null = null;

    for (const entry of history) {
      const date = entry.session.sessionDate;
      if (lastCompletedDate === null || date > lastCompletedDate) {
        lastCompletedDate = date;
      }
      if (date >= sevenDaysAgo && date <= today) {
        completedLast7Days += 1;
      }
      totalCompletedSets += entry.completedSetCount;
      kgCents += Math.round(entry.volumeByUnit.kg * 100);
      lbCents += Math.round(entry.volumeByUnit.lb * 100);
    }

    return {
      totalCompletedSessions: history.length,
      completedLast7Days,
      lastCompletedDate,
      totalCompletedSets,
      volumeByUnit: { kg: kgCents / 100, lb: lbCents / 100 },
      activeInProgressSessionId: active?.id ?? null,
    };
  }
}
