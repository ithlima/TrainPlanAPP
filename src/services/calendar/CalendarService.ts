import {
  WEEKDAY_NAMES_PT_BR,
  WEEKDAY_ORDER_MON_FIRST,
  buildMonthGrid,
  buildWeekDates,
  createAppError,
  formatMonthYearLabel,
  getDayOfWeekCivil,
  resolveCalendarDayBadge,
} from '@/domain';
import type {
  CalendarDayCellSummary,
  CalendarDayDetailView,
  CalendarDayOverride,
  CalendarMonthCellView,
  CalendarMonthView,
  CalendarPeriodSummary,
  CalendarWeekView,
  PlannedWorkoutItem,
  SessionExecutionView,
  UnitOfWork,
  WeeklySchedule,
  WeeklyScheduleDayView,
  WorkoutSession,
  WorkoutTemplate,
} from '@/domain';

import type { WorkoutSessionService } from '../sessions/WorkoutSessionService';

function validateDayOfWeek(dayOfWeek: number): void {
  if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
    throw createAppError('ERR-VAL-INPUT', 'dia da semana deve estar entre 0 e 6');
  }
}

function buildPeriodSummary(
  fromDate: string,
  toDate: string,
  summaries: readonly CalendarDayCellSummary[],
): CalendarPeriodSummary {
  let completedSessionsCount = 0;
  let activeWorkoutDaysCount = 0;
  let restDaysCount = 0;
  let plannedDaysCount = 0;

  for (const day of summaries) {
    completedSessionsCount += day.completedSessionsCount;
    if (day.completedSessionsCount > 0) {
      activeWorkoutDaysCount += 1;
    }
    if (day.isRestDay) {
      restDaysCount += 1;
    }
    if (day.plannedWorkouts.length > 0) {
      plannedDaysCount += 1;
    }
  }

  return {
    fromDate,
    toDate,
    completedSessionsCount,
    activeWorkoutDaysCount,
    restDaysCount,
    plannedDaysCount,
  };
}

/**
 * Serviço de aplicação do Calendário mensal/semanal e Programação Semanal (`MOD-07`).
 * Preserva estritamente a separação planejado ≠ executado e nunca altera sessões antigas.
 */
export class CalendarService {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly workoutSessionService: WorkoutSessionService,
  ) {}

  async getMonthView(year: number, month: number): Promise<CalendarMonthView> {
    const grid = buildMonthGrid(year, month);
    const fromDate = grid[0]?.date ?? `${year}-${String(month).padStart(2, '0')}-01`;
    const toDate = grid[grid.length - 1]?.date ?? fromDate;

    const summariesByDate = await this.buildSummariesMap(
      grid.map((cell) => cell.date),
      fromDate,
      toDate,
    );

    const cells: CalendarMonthCellView[] = grid.map((cell) => {
      const summary = summariesByDate.get(cell.date) ?? {
        date: cell.date,
        dayOfWeek: cell.dayOfWeek,
        plannedWorkouts: [],
        completedSessionsCount: 0,
        interruptedSessionsCount: 0,
        inProgressSessionsCount: 0,
        isRestDay: false,
        hasRestDayOverlap: false,
        badge: 'EMPTY' as const,
      };
      return { ...cell, summary };
    });

    const currentMonthSummaries = cells
      .filter((cell) => cell.isCurrentMonth)
      .map((cell) => cell.summary);
    const firstMonthDate = currentMonthSummaries[0]?.date ?? fromDate;
    const lastMonthDate = currentMonthSummaries[currentMonthSummaries.length - 1]?.date ?? toDate;

    return {
      year,
      month,
      label: formatMonthYearLabel(year, month),
      cells,
      periodSummary: buildPeriodSummary(firstMonthDate, lastMonthDate, currentMonthSummaries),
    };
  }

  async getWeekView(referenceDate: string): Promise<CalendarWeekView> {
    const weekDates = buildWeekDates(referenceDate);
    const weekStart = weekDates[0] ?? referenceDate;
    const weekEnd = weekDates[weekDates.length - 1] ?? referenceDate;

    const summariesByDate = await this.buildSummariesMap(weekDates, weekStart, weekEnd);
    const days: CalendarDayCellSummary[] = weekDates.map(
      (date) =>
        summariesByDate.get(date) ?? {
          date,
          dayOfWeek: getDayOfWeekCivil(date),
          plannedWorkouts: [],
          completedSessionsCount: 0,
          interruptedSessionsCount: 0,
          inProgressSessionsCount: 0,
          isRestDay: false,
          hasRestDayOverlap: false,
          badge: 'EMPTY' as const,
        },
    );

    return {
      weekStart,
      weekEnd,
      days,
      periodSummary: buildPeriodSummary(weekStart, weekEnd, days),
    };
  }

  async getDayDetail(civilDate: string): Promise<CalendarDayDetailView> {
    const dayOfWeek = getDayOfWeekCivil(civilDate);
    const repos = this.unitOfWork.repositories;

    const [templates, weeklyRules, overrides, sessions] = await Promise.all([
      repos.workoutTemplates.listAllRecords(),
      repos.weeklySchedules.listByDay(dayOfWeek, true),
      repos.calendarDayOverrides.listByDateRange(civilDate, civilDate),
      repos.workoutSessions.list({
        fromDate: civilDate,
        toDate: civilDate,
        statuses: ['COMPLETED', 'INTERRUPTED', 'IN_PROGRESS'],
      }),
    ]);

    const templateMap = new Map(templates.map((item) => [item.id, item]));
    const { plannedWorkouts, isRestDay, restDayOverride } = this.resolveDayPlan(
      weeklyRules,
      overrides,
      templateMap,
    );

    const completedSessions: SessionExecutionView[] = [];
    const interruptedSessions: SessionExecutionView[] = [];
    const inProgressSessions: SessionExecutionView[] = [];

    for (const session of sessions) {
      const view = await this.workoutSessionService.getSessionView(session.id);
      if (!view) {
        continue;
      }
      if (session.status === 'COMPLETED') {
        completedSessions.push(view);
      } else if (session.status === 'INTERRUPTED') {
        interruptedSessions.push(view);
      } else {
        inProgressSessions.push(view);
      }
    }

    return {
      date: civilDate,
      dayOfWeek,
      plannedWorkouts,
      isRestDay,
      restDayOverrideId: restDayOverride?.id ?? null,
      restDayNotes: restDayOverride?.notes ?? null,
      hasRestDayOverlap: isRestDay && completedSessions.length > 0,
      completedSessions,
      interruptedSessions,
      inProgressSessions,
    };
  }

  async getWeeklySchedule(): Promise<WeeklyScheduleDayView[]> {
    const [activeRules, templates] = await Promise.all([
      this.unitOfWork.repositories.weeklySchedules.listActive(),
      this.unitOfWork.repositories.workoutTemplates.listAllRecords(),
    ]);
    const templateMap = new Map(templates.map((item) => [item.id, item]));

    return WEEKDAY_ORDER_MON_FIRST.map((dayOfWeek) => {
      const dayRules = activeRules
        .filter((rule) => rule.dayOfWeek === dayOfWeek)
        .sort((a, b) => a.displayOrder - b.displayOrder);
      const isRestDay = dayRules.some((rule) => rule.entryType === 'REST');

      return {
        dayOfWeek,
        dayName: WEEKDAY_NAMES_PT_BR[dayOfWeek] ?? '',
        isRestDay,
        entries: dayRules.map((schedule) => ({
          schedule,
          templateTitle: schedule.templateId
            ? (templateMap.get(schedule.templateId)?.title ?? 'Modelo removido')
            : null,
        })),
      };
    });
  }

  async addWeeklyWorkout(
    dayOfWeek: number,
    templateId: string,
    notes?: string | null,
  ): Promise<WeeklySchedule> {
    validateDayOfWeek(dayOfWeek);
    return this.unitOfWork.runInTransaction(async ({ repositories }) => {
      const template = await repositories.workoutTemplates.findById(templateId);
      if (!template || template.deletedAt !== null) {
        throw createAppError('ERR-DOM-NOT-FOUND', 'modelo de treino');
      }
      if (template.status !== 'ACTIVE') {
        throw createAppError(
          'ERR-DOM-INVALID-STATE',
          'apenas modelos ativos podem ser programados',
        );
      }

      const existing = await repositories.weeklySchedules.listByDay(dayOfWeek, true);
      for (const rule of existing) {
        if (rule.entryType === 'REST') {
          await repositories.weeklySchedules.softDelete(rule.id);
        }
      }

      const workoutRules = existing.filter((rule) => rule.entryType === 'WORKOUT');
      const nextOrder = workoutRules.reduce((max, item) => Math.max(max, item.displayOrder), 0) + 1;

      return repositories.weeklySchedules.create({
        dayOfWeek,
        entryType: 'WORKOUT',
        templateId,
        displayOrder: nextOrder,
        notes: notes ?? null,
      });
    });
  }

  async setWeeklyRestDay(dayOfWeek: number, notes?: string | null): Promise<WeeklySchedule> {
    validateDayOfWeek(dayOfWeek);
    return this.unitOfWork.runInTransaction(async ({ repositories }) => {
      const existing = await repositories.weeklySchedules.listByDay(dayOfWeek, true);
      for (const rule of existing) {
        await repositories.weeklySchedules.softDelete(rule.id);
      }
      return repositories.weeklySchedules.create({
        dayOfWeek,
        entryType: 'REST',
        templateId: null,
        displayOrder: 1,
        notes: notes ?? null,
      });
    });
  }

  async removeWeeklyScheduleEntry(scheduleId: string): Promise<void> {
    await this.unitOfWork.repositories.weeklySchedules.softDelete(scheduleId);
  }

  async moveWeeklyScheduleEntry(
    scheduleId: string,
    targetDayOfWeek: number,
  ): Promise<WeeklySchedule> {
    validateDayOfWeek(targetDayOfWeek);
    return this.unitOfWork.runInTransaction(async ({ repositories }) => {
      const current = await repositories.weeklySchedules.findById(scheduleId);
      if (!current || current.deletedAt !== null) {
        throw createAppError('ERR-DOM-NOT-FOUND', 'regra de agenda semanal');
      }
      if (current.dayOfWeek === targetDayOfWeek) {
        return current;
      }

      await repositories.weeklySchedules.softDelete(scheduleId);

      const targetRules = await repositories.weeklySchedules.listByDay(targetDayOfWeek, true);
      if (current.entryType === 'REST') {
        for (const rule of targetRules) {
          await repositories.weeklySchedules.softDelete(rule.id);
        }
        return repositories.weeklySchedules.create({
          dayOfWeek: targetDayOfWeek,
          entryType: 'REST',
          templateId: null,
          displayOrder: 1,
          notes: current.notes,
        });
      }

      for (const rule of targetRules) {
        if (rule.entryType === 'REST') {
          await repositories.weeklySchedules.softDelete(rule.id);
        }
      }
      const workoutRules = targetRules.filter((rule) => rule.entryType === 'WORKOUT');
      const nextOrder = workoutRules.reduce((max, item) => Math.max(max, item.displayOrder), 0) + 1;

      return repositories.weeklySchedules.create({
        dayOfWeek: targetDayOfWeek,
        entryType: 'WORKOUT',
        templateId: current.templateId,
        displayOrder: nextOrder,
        notes: current.notes,
      });
    });
  }

  async reorderWeeklyDayEntries(dayOfWeek: number, orderedIds: readonly string[]): Promise<void> {
    validateDayOfWeek(dayOfWeek);
    await this.unitOfWork.runInTransaction(async ({ repositories }) => {
      const existing = await repositories.weeklySchedules.listByDay(dayOfWeek, true);
      const existingIds = new Set(existing.map((item) => item.id));
      if (existing.length !== orderedIds.length || orderedIds.some((id) => !existingIds.has(id))) {
        throw createAppError('ERR-DOM-REORDER-MISMATCH');
      }
      for (let index = 0; index < orderedIds.length; index += 1) {
        const id = orderedIds[index];
        if (id !== undefined) {
          await repositories.weeklySchedules.update(id, { displayOrder: index + 1 });
        }
      }
    });
  }

  async scheduleWorkoutForDate(
    civilDate: string,
    templateId: string,
    notes?: string | null,
  ): Promise<CalendarDayOverride> {
    const template = await this.unitOfWork.repositories.workoutTemplates.findById(templateId);
    if (!template || template.deletedAt !== null) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'modelo de treino');
    }
    const existing = await this.unitOfWork.repositories.calendarDayOverrides.listByDateRange(
      civilDate,
      civilDate,
    );
    const nextOrder =
      existing
        .filter((item) => item.overrideType === 'SCHEDULED_WORKOUT')
        .reduce((max, item) => Math.max(max, item.displayOrder), 0) + 1;

    return this.unitOfWork.repositories.calendarDayOverrides.create({
      calendarDate: civilDate,
      overrideType: 'SCHEDULED_WORKOUT',
      templateId,
      displayOrder: nextOrder,
      notes: notes ?? null,
    });
  }

  async setRestDayForDate(civilDate: string, notes?: string | null): Promise<CalendarDayOverride> {
    const existing = await this.unitOfWork.repositories.calendarDayOverrides.listByDateRange(
      civilDate,
      civilDate,
    );
    const currentRest = existing.find((item) => item.overrideType === 'REST_DAY');
    if (currentRest) {
      return currentRest;
    }
    return this.unitOfWork.repositories.calendarDayOverrides.create({
      calendarDate: civilDate,
      overrideType: 'REST_DAY',
      templateId: null,
      displayOrder: 1,
      notes: notes ?? null,
    });
  }

  async removeRestDayForDate(civilDate: string): Promise<void> {
    const existing = await this.unitOfWork.repositories.calendarDayOverrides.listByDateRange(
      civilDate,
      civilDate,
    );
    for (const item of existing) {
      if (item.overrideType === 'REST_DAY') {
        await this.unitOfWork.repositories.calendarDayOverrides.softDelete(item.id);
      }
    }
  }

  async removeDateOverride(overrideId: string): Promise<void> {
    await this.unitOfWork.repositories.calendarDayOverrides.softDelete(overrideId);
  }

  private async buildSummariesMap(
    dates: readonly string[],
    fromDate: string,
    toDate: string,
  ): Promise<Map<string, CalendarDayCellSummary>> {
    const repos = this.unitOfWork.repositories;
    const [templates, weeklyRules, overrides, sessions] = await Promise.all([
      repos.workoutTemplates.listAllRecords(),
      repos.weeklySchedules.listActive(),
      repos.calendarDayOverrides.listByDateRange(fromDate, toDate),
      repos.workoutSessions.list({
        fromDate,
        toDate,
        statuses: ['COMPLETED', 'INTERRUPTED', 'IN_PROGRESS'],
      }),
    ]);

    const templateMap = new Map(templates.map((item) => [item.id, item]));
    const weeklyByDay = new Map<number, WeeklySchedule[]>();
    for (const rule of weeklyRules) {
      const bucket = weeklyByDay.get(rule.dayOfWeek) ?? [];
      bucket.push(rule);
      weeklyByDay.set(rule.dayOfWeek, bucket);
    }

    const overridesByDate = new Map<string, CalendarDayOverride[]>();
    for (const ov of overrides) {
      const bucket = overridesByDate.get(ov.calendarDate) ?? [];
      bucket.push(ov);
      overridesByDate.set(ov.calendarDate, bucket);
    }

    const sessionsByDate = new Map<string, WorkoutSession[]>();
    for (const session of sessions) {
      const bucket = sessionsByDate.get(session.sessionDate) ?? [];
      bucket.push(session);
      sessionsByDate.set(session.sessionDate, bucket);
    }

    const result = new Map<string, CalendarDayCellSummary>();
    for (const date of dates) {
      const dayOfWeek = getDayOfWeekCivil(date);
      const { plannedWorkouts, isRestDay } = this.resolveDayPlan(
        weeklyByDay.get(dayOfWeek) ?? [],
        overridesByDate.get(date) ?? [],
        templateMap,
      );
      const daySessions = sessionsByDate.get(date) ?? [];
      const completedSessionsCount = daySessions.filter((s) => s.status === 'COMPLETED').length;
      const interruptedSessionsCount = daySessions.filter((s) => s.status === 'INTERRUPTED').length;
      const inProgressSessionsCount = daySessions.filter((s) => s.status === 'IN_PROGRESS').length;

      result.set(date, {
        date,
        dayOfWeek,
        plannedWorkouts,
        completedSessionsCount,
        interruptedSessionsCount,
        inProgressSessionsCount,
        isRestDay,
        hasRestDayOverlap: isRestDay && completedSessionsCount > 0,
        badge: resolveCalendarDayBadge({
          plannedCount: plannedWorkouts.length,
          completedCount: completedSessionsCount,
          isRestDay,
        }),
      });
    }

    return result;
  }

  private resolveDayPlan(
    weeklyRules: readonly WeeklySchedule[],
    overrides: readonly CalendarDayOverride[],
    templateMap: ReadonlyMap<string, WorkoutTemplate>,
  ): {
    readonly plannedWorkouts: PlannedWorkoutItem[];
    readonly isRestDay: boolean;
    readonly restDayOverride: CalendarDayOverride | null;
  } {
    const restDayOverride = overrides.find((item) => item.overrideType === 'REST_DAY') ?? null;
    const hasWeeklyRest = weeklyRules.some((item) => item.entryType === 'REST');
    const isRestDay = restDayOverride !== null || hasWeeklyRest;

    const plannedWorkouts: PlannedWorkoutItem[] = [];
    const sortedWeekly = [...weeklyRules].sort((a, b) => a.displayOrder - b.displayOrder);
    for (const rule of sortedWeekly) {
      if (rule.entryType !== 'WORKOUT' || rule.templateId === null) {
        continue;
      }
      const tpl = templateMap.get(rule.templateId);
      if (!tpl || tpl.deletedAt !== null || tpl.status !== 'ACTIVE') {
        continue;
      }
      plannedWorkouts.push({
        source: 'WEEKLY_SCHEDULE',
        entryId: rule.id,
        templateId: tpl.id,
        templateTitle: tpl.title,
        templateStatus: tpl.status,
        displayOrder: rule.displayOrder,
        notes: rule.notes,
      });
    }

    const sortedOverrides = [...overrides].sort((a, b) => a.displayOrder - b.displayOrder);
    for (const ov of sortedOverrides) {
      if (ov.overrideType !== 'SCHEDULED_WORKOUT' || ov.templateId === null) {
        continue;
      }
      const tpl = templateMap.get(ov.templateId);
      if (!tpl || tpl.deletedAt !== null || tpl.status !== 'ACTIVE') {
        continue;
      }
      plannedWorkouts.push({
        source: 'DATE_OVERRIDE',
        entryId: ov.id,
        templateId: tpl.id,
        templateTitle: tpl.title,
        templateStatus: tpl.status,
        displayOrder: ov.displayOrder,
        notes: ov.notes,
      });
    }

    return { plannedWorkouts, isRestDay, restDayOverride };
  }
}
