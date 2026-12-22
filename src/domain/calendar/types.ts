/**
 * Tipos e regras puras de projeção do Módulo 7 — Calendário e Programação Semanal.
 */
import type { WeeklySchedule, WorkoutTemplateStatus } from '../entities/types';
import type { SessionExecutionView } from '../sessions/types';

import type { MonthGridCell } from './dates';

export type CalendarDayBadge = 'EMPTY' | 'PLANNED' | 'REST' | 'COMPLETED' | 'MIXED';

export interface PlannedWorkoutItem {
  readonly source: 'WEEKLY_SCHEDULE' | 'DATE_OVERRIDE';
  readonly entryId: string;
  readonly templateId: string;
  readonly templateTitle: string;
  readonly templateStatus: WorkoutTemplateStatus;
  readonly displayOrder: number;
  readonly notes: string | null;
}

export interface CalendarDayCellSummary {
  readonly date: string;
  readonly dayOfWeek: number;
  readonly plannedWorkouts: readonly PlannedWorkoutItem[];
  readonly completedSessionsCount: number;
  readonly interruptedSessionsCount: number;
  readonly inProgressSessionsCount: number;
  readonly isRestDay: boolean;
  readonly hasRestDayOverlap: boolean;
  readonly badge: CalendarDayBadge;
}

export interface CalendarPeriodSummary {
  readonly fromDate: string;
  readonly toDate: string;
  readonly completedSessionsCount: number;
  readonly activeWorkoutDaysCount: number;
  readonly restDaysCount: number;
  readonly plannedDaysCount: number;
}

export interface CalendarMonthCellView extends MonthGridCell {
  readonly summary: CalendarDayCellSummary;
}

export interface CalendarMonthView {
  readonly year: number;
  readonly month: number;
  readonly label: string;
  readonly cells: readonly CalendarMonthCellView[];
  readonly periodSummary: CalendarPeriodSummary;
}

export interface CalendarWeekView {
  readonly weekStart: string;
  readonly weekEnd: string;
  readonly days: readonly CalendarDayCellSummary[];
  readonly periodSummary: CalendarPeriodSummary;
}

export interface CalendarDayDetailView {
  readonly date: string;
  readonly dayOfWeek: number;
  readonly plannedWorkouts: readonly PlannedWorkoutItem[];
  readonly isRestDay: boolean;
  readonly restDayOverrideId: string | null;
  readonly restDayNotes: string | null;
  readonly hasRestDayOverlap: boolean;
  readonly completedSessions: readonly SessionExecutionView[];
  readonly interruptedSessions: readonly SessionExecutionView[];
  readonly inProgressSessions: readonly SessionExecutionView[];
}

export interface WeeklyScheduleEntryView {
  readonly schedule: WeeklySchedule;
  readonly templateTitle: string | null;
}

export interface WeeklyScheduleDayView {
  readonly dayOfWeek: number;
  readonly dayName: string;
  readonly entries: readonly WeeklyScheduleEntryView[];
  readonly isRestDay: boolean;
}

export function resolveCalendarDayBadge(input: {
  readonly plannedCount: number;
  readonly completedCount: number;
  readonly isRestDay: boolean;
}): CalendarDayBadge {
  const { plannedCount, completedCount, isRestDay } = input;
  if (completedCount > 0 && isRestDay) {
    return 'MIXED';
  }
  if (completedCount > 0) {
    return 'COMPLETED';
  }
  if (isRestDay) {
    return 'REST';
  }
  if (plannedCount > 0) {
    return 'PLANNED';
  }
  return 'EMPTY';
}
