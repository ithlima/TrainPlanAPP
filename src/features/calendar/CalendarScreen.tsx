import { useCallback, useEffect, useState, useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppServices } from '@/bootstrap';
import { AppButton, AppCard, ScreenHeader, SegmentedControl, WeekStrip } from '@/components';
import type { WeekStripDayState } from '@/components';
import {
  WEEKDAY_SHORT_MON_FIRST,
  addDaysCivil,
  addMonthsCivil,
  formatCivilDatePtBr,
  isAppError,
  parseCivilDateParts,
  toLocalCivilDate,
} from '@/domain';
import type {
  CalendarDayBadge,
  CalendarDayDetailView,
  CalendarMonthView,
  CalendarWeekView,
} from '@/domain';
import {
  fonts,
  radii,
  readableContentStyle,
  spacing,
  TAB_BAR_CLEARANCE,
  typography,
  useThemeColors,
} from '@/theme';
import type { ColorPalette } from '@/theme';

import { CalendarDayPanel } from './CalendarDayPanel';

type CalendarViewMode = 'MONTH' | 'WEEK';

const MODE_OPTIONS: readonly { readonly value: CalendarViewMode; readonly label: string }[] = [
  { value: 'MONTH', label: 'Mensal' },
  { value: 'WEEK', label: 'Semanal' },
];

const BADGE_LABEL: Readonly<Record<CalendarDayBadge, string>> = {
  EMPTY: '',
  PLANNED: '•',
  REST: 'D',
  COMPLETED: '✓',
  MIXED: '✓D',
};

export interface CalendarScreenProps {
  readonly initialDate?: string;
  readonly refreshTick?: number;
  readonly onOpenWeeklySchedule: () => void;
  readonly onAddFreeWorkout: (date: string) => void;
  readonly onAddWorkout: (date: string, suggestedTemplateIds: readonly string[]) => void;
  readonly onStartTemplateWorkout: (date: string, templateId: string) => void;
  readonly onOpenSession: (sessionId: string) => void;
  readonly onBack?: () => void;
}

export function CalendarScreen({
  initialDate,
  refreshTick = 0,
  onOpenWeeklySchedule,
  onAddFreeWorkout,
  onAddWorkout,
  onStartTemplateWorkout,
  onOpenSession,
  onBack,
}: CalendarScreenProps) {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { calendarService } = useAppServices();
  const today = toLocalCivilDate();
  const [mode, setMode] = useState<CalendarViewMode>('MONTH');
  const [selectedDate, setSelectedDate] = useState<string>(() => initialDate ?? today);
  const [cursorYear, setCursorYear] = useState<number>(
    () => parseCivilDateParts(initialDate ?? today).year,
  );
  const [cursorMonth, setCursorMonth] = useState<number>(
    () => parseCivilDateParts(initialDate ?? today).month,
  );
  const [monthView, setMonthView] = useState<CalendarMonthView | null>(null);
  const [weekView, setWeekView] = useState<CalendarWeekView | null>(null);
  const [dayDetail, setDayDetail] = useState<CalendarDayDetailView | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const reloadAll = useCallback(
    async (targetDate: string, year: number, month: number, viewMode: CalendarViewMode) => {
      const [detail, period] = await Promise.all([
        calendarService.getDayDetail(targetDate),
        viewMode === 'MONTH'
          ? calendarService.getMonthView(year, month)
          : calendarService.getWeekView(targetDate),
      ]);
      setDayDetail(detail);
      if (viewMode === 'MONTH') {
        setMonthView(period as CalendarMonthView);
      } else {
        setWeekView(period as CalendarWeekView);
      }
    },
    [calendarService],
  );

  useEffect(() => {
    let active = true;
    const periodPromise =
      mode === 'MONTH'
        ? calendarService.getMonthView(cursorYear, cursorMonth)
        : calendarService.getWeekView(selectedDate);

    Promise.all([calendarService.getDayDetail(selectedDate), periodPromise])
      .then(([detail, period]) => {
        if (!active) {
          return;
        }
        setDayDetail(detail);
        if (mode === 'MONTH') {
          setMonthView(period as CalendarMonthView);
        } else {
          setWeekView(period as CalendarWeekView);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setFeedbackError(
            isAppError(error) ? error.userMessage : 'Não foi possível carregar o calendário.',
          );
        }
      });

    return () => {
      active = false;
    };
  }, [calendarService, mode, cursorYear, cursorMonth, selectedDate, refreshTick]);

  const handleNavigate = (direction: -1 | 1) => {
    setFeedbackError(null);
    if (mode === 'MONTH') {
      const next = addMonthsCivil(cursorYear, cursorMonth, direction);
      setCursorYear(next.year);
      setCursorMonth(next.month);
    } else {
      const nextDate = addDaysCivil(selectedDate, direction * 7);
      const parts = parseCivilDateParts(nextDate);
      setSelectedDate(nextDate);
      setCursorYear(parts.year);
      setCursorMonth(parts.month);
    }
  };

  const handleJumpToday = () => {
    const parts = parseCivilDateParts(today);
    setSelectedDate(today);
    setCursorYear(parts.year);
    setCursorMonth(parts.month);
  };

  const handleToggleRestDay = async (date: string, currentlyOverrideRest: boolean) => {
    setBusy(true);
    setFeedbackError(null);
    try {
      if (currentlyOverrideRest) {
        await calendarService.removeRestDayForDate(date);
      } else {
        await calendarService.setRestDayForDate(date);
      }
      await reloadAll(selectedDate, cursorYear, cursorMonth, mode);
    } catch (error) {
      setFeedbackError(
        isAppError(error) ? error.userMessage : 'Não foi possível atualizar o dia de descanso.',
      );
    } finally {
      setBusy(false);
    }
  };

  const periodSummary = mode === 'MONTH' ? monthView?.periodSummary : weekView?.periodSummary;
  const periodTitle =
    mode === 'MONTH'
      ? (monthView?.label ?? '')
      : weekView
        ? `${formatCivilDatePtBr(weekView.weekStart)} — ${formatCivilDatePtBr(weekView.weekEnd)}`
        : '';

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={[readableContentStyle, styles.content]}>
        <ScreenHeader
          title="Calendário"
          subtitle="Organize sua programação semanal, acompanhe check-ins reais e dias de descanso."
          onBack={onBack}
        />

        <View style={styles.topBar}>
          <SegmentedControl
            options={MODE_OPTIONS}
            value={mode}
            onChange={setMode}
            accessibilityGroupLabel="Alternar visualização do calendário"
          />
          <View style={styles.topActions}>
            <AppButton label="Hoje" variant="secondary" compact onPress={handleJumpToday} />
            <AppButton
              label="Programação semanal"
              variant="secondary"
              compact
              onPress={onOpenWeeklySchedule}
            />
          </View>
        </View>

        <View style={styles.navBar}>
          <AppButton
            label="← Anterior"
            variant="secondary"
            compact
            onPress={() => handleNavigate(-1)}
          />
          <Text style={styles.periodLabel}>{periodTitle}</Text>
          <AppButton
            label="Próximo →"
            variant="secondary"
            compact
            onPress={() => handleNavigate(1)}
          />
        </View>

        {feedbackError ? (
          <View style={styles.errorBanner}>
            <Text accessibilityRole="alert" style={styles.errorText}>
              {feedbackError}
            </Text>
          </View>
        ) : null}

        {periodSummary ? (
          <AppCard>
            <Text style={styles.summaryTitle}>Resumo do período</Text>
            <Text style={styles.summaryLine}>
              {`Concluídos: ${periodSummary.completedSessionsCount} · Dias treinados: ${periodSummary.activeWorkoutDaysCount}`}
            </Text>
            <Text style={styles.summaryLine}>
              {`Descansos: ${periodSummary.restDaysCount} · Dias planejados: ${periodSummary.plannedDaysCount}`}
            </Text>
          </AppCard>
        ) : null}

        <AppCard>
          <View style={styles.weekdayRow}>
            {WEEKDAY_SHORT_MON_FIRST.map((short) => (
              <Text key={short} style={styles.weekdayLabel}>
                {short}
              </Text>
            ))}
          </View>

          {mode === 'MONTH' && monthView ? (
            <View style={styles.monthGrid}>
              {monthView.cells.map((cell) => {
                const isSelected = cell.date === selectedDate;
                const badgeText =
                  cell.summary.completedSessionsCount > 1
                    ? `✓${cell.summary.completedSessionsCount}`
                    : BADGE_LABEL[cell.summary.badge];
                return (
                  <Pressable
                    key={cell.date}
                    accessibilityRole="button"
                    accessibilityLabel={`Dia ${formatCivilDatePtBr(cell.date)}`}
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => {
                      setSelectedDate(cell.date);
                      if (!cell.isCurrentMonth) {
                        const parts = parseCivilDateParts(cell.date);
                        setCursorYear(parts.year);
                        setCursorMonth(parts.month);
                      }
                    }}
                    style={[styles.dayCell, !cell.isCurrentMonth ? styles.dayCellOutside : null]}
                  >
                    <View
                      style={[
                        styles.dayDisc,
                        cell.summary.badge === 'COMPLETED' ? styles.dayCompleted : null,
                        cell.summary.badge === 'REST' ? styles.dayRest : null,
                        cell.summary.badge === 'PLANNED' ? styles.dayPlanned : null,
                        cell.summary.badge === 'MIXED' ? styles.dayMixed : null,
                        isSelected ? styles.daySelected : null,
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayNumber,
                          cell.summary.badge === 'COMPLETED' || cell.summary.badge === 'MIXED'
                            ? styles.dayNumberOnPrimary
                            : null,
                          !cell.isCurrentMonth ? styles.dimText : null,
                        ]}
                      >
                        {cell.dayNumber}
                      </Text>
                    </View>
                    {badgeText &&
                    cell.summary.badge !== 'COMPLETED' &&
                    cell.summary.badge !== 'PLANNED' ? (
                      <Text style={styles.dayBadge}>{badgeText}</Text>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {mode === 'WEEK' && weekView ? (
            <View style={styles.weekList}>
              <WeekStrip
                days={weekView.days.map((day) => {
                  const state: WeekStripDayState =
                    day.completedSessionsCount > 0 && day.plannedWorkouts.length > 0
                      ? 'mixed'
                      : day.completedSessionsCount > 0
                        ? 'done'
                        : day.plannedWorkouts.length > 0
                          ? 'planned'
                          : 'rest';
                  return { date: day.date, state };
                })}
                today={today}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
              />
            </View>
          ) : null}

          <View style={styles.legend}>
            <View style={styles.legendPair}>
              <View style={[styles.legendDot, { backgroundColor: colors.primary }]} />
              <Text style={styles.legendItem}>Concluído</Text>
            </View>
            <View style={styles.legendPair}>
              <View
                style={[
                  styles.legendDot,
                  {
                    backgroundColor: colors.accentSoft,
                    borderWidth: 1.5,
                    borderColor: colors.primary,
                  },
                ]}
              />
              <Text style={styles.legendItem}>Programado</Text>
            </View>
            <View style={styles.legendPair}>
              <View
                style={[
                  styles.legendDot,
                  {
                    backgroundColor: colors.warningSurface,
                    borderWidth: 1,
                    borderColor: colors.warning,
                  },
                ]}
              />
              <Text style={styles.legendItem}>Descanso</Text>
            </View>
          </View>
        </AppCard>

        {dayDetail ? (
          <CalendarDayPanel
            detail={dayDetail}
            busy={busy}
            onAddFreeWorkout={onAddFreeWorkout}
            onAddWorkout={onAddWorkout}
            onStartTemplateWorkout={onStartTemplateWorkout}
            onToggleRestDay={(date, hasOverride) => {
              void handleToggleRestDay(date, hasOverride);
            }}
            onOpenSession={onOpenSession}
          />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function createStyles(colors: ColorPalette) {
  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      padding: spacing.margin,
      gap: spacing.md,
      paddingBottom: TAB_BAR_CLEARANCE,
    },
    topBar: {
      gap: spacing.sm,
    },
    topActions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs + 2,
    },
    navBar: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: spacing.sm,
    },
    periodLabel: {
      flex: 1,
      textAlign: 'center',
      color: colors.textPrimary,
      fontFamily: fonts.display,
      fontSize: 22,
      lineHeight: 26,
      textTransform: 'uppercase',
    },
    summaryTitle: {
      color: colors.textPrimary,
      fontFamily: fonts.display,
      fontSize: 18,
      textTransform: 'uppercase',
    },
    summaryLine: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
    },
    weekdayRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    weekdayLabel: {
      width: '14.28%',
      textAlign: 'center',
      color: colors.textSecondary,
      fontSize: typography.captionSize - 1,
      fontWeight: '700',
    },
    monthGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
    },
    dayCell: {
      width: '14.28%',
      minHeight: 48,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 3,
    },
    dayDisc: {
      width: 36,
      height: 36,
      borderRadius: radii.full,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: 'transparent',
    },
    dayCellOutside: {
      opacity: 0.4,
    },
    dayCompleted: {
      backgroundColor: colors.primary,
    },
    dayRest: {
      backgroundColor: colors.warningSurface,
    },
    dayPlanned: {
      backgroundColor: colors.accentSoft,
      borderColor: colors.primary,
    },
    dayMixed: {
      backgroundColor: colors.primary,
      borderColor: colors.warning,
    },
    daySelected: {
      borderColor: colors.textPrimary,
      borderWidth: 2.5,
    },
    dayNumber: {
      color: colors.textPrimary,
      fontFamily: fonts.display,
      fontSize: 18,
      lineHeight: 22,
      fontVariant: ['tabular-nums'],
    },
    dayNumberOnPrimary: {
      color: colors.primaryText,
    },
    dimText: {
      color: colors.textSecondary,
    },
    dayBadge: {
      color: colors.primary,
      fontSize: 9,
      fontWeight: '700',
      minHeight: 11,
      marginTop: 1,
    },
    weekList: {
      gap: spacing.xs + 2,
    },
    legend: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.md,
      marginTop: spacing.xs,
    },
    legendPair: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    legendDot: {
      width: 12,
      height: 12,
      borderRadius: radii.full,
    },
    legendItem: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
    },
    errorBanner: {
      backgroundColor: colors.dangerSurface,
      borderColor: colors.danger,
      borderWidth: 1,
      borderRadius: radii.md,
      padding: spacing.sm + 4,
    },
    errorText: {
      color: colors.danger,
      fontSize: typography.captionSize,
      fontWeight: '600',
    },
  });
}
