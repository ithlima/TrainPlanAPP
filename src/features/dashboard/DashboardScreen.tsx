import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppServices } from '@/bootstrap';
import {
  AppButton,
  AppCard,
  AppIcon,
  BrandMarkSvg,
  DateBlock,
  Figure,
  SetTokens,
  WeekStrip,
} from '@/components';
import type { WeekStripDay, WeekStripDayState } from '@/components';
import { formatWeekdayWithDatePtBr, isAppError, toLocalCivilDate } from '@/domain';
import type {
  CalendarDayBadge,
  CalendarWeekView,
  DashboardIndicators,
  SessionExecutionView,
  SessionHistoryEntry,
  TemplateDetailView,
} from '@/domain';
import {
  fonts,
  getCardElevation,
  hairline,
  radii,
  readableContentStyle,
  spacing,
  TAB_BAR_CLEARANCE,
  touchTargets,
  typography,
  usePlatePalette,
  useTheme,
} from '@/theme';

function mapBadgeToStripState(badge: CalendarDayBadge): WeekStripDayState {
  switch (badge) {
    case 'COMPLETED':
      return 'done';
    case 'MIXED':
      return 'mixed';
    case 'PLANNED':
      return 'planned';
    default:
      return 'rest';
  }
}

function formatVolume(kg: number, lb: number): string {
  if (lb > 0 && kg > 0) {
    return `${Math.round(kg)} kg · ${Math.round(lb)} lb`;
  }
  if (lb > 0) {
    return `${Math.round(lb)} lb`;
  }
  return `${Math.round(kg)} kg`;
}

interface DashboardState {
  readonly weekView: CalendarWeekView;
  readonly indicators: DashboardIndicators;
  readonly recentHistory: readonly SessionHistoryEntry[];
  readonly activeSession: SessionExecutionView | null;
  readonly nextPlanned: {
    readonly date: string;
    readonly templateId: string;
    readonly templateTitle: string;
    readonly details: TemplateDetailView | null;
  } | null;
}

export interface DashboardScreenProps {
  readonly referenceDate?: string;
  readonly refreshTick?: number;
  readonly onOpenCalendar: () => void;
  readonly onOpenStartWorkout: (options?: {
    readonly date?: string;
    readonly templateId?: string;
  }) => void;
  readonly onOpenActiveSession: (sessionId: string) => void;
  readonly onOpenSessionDetail: (sessionId: string) => void;
  readonly onOpenHistory: () => void;
  readonly onOpenAnalytics: () => void;
  readonly onOpenSettings: () => void;
}

export function DashboardScreen({
  referenceDate,
  refreshTick = 0,
  onOpenCalendar,
  onOpenStartWorkout,
  onOpenActiveSession,
  onOpenSessionDetail,
  onOpenHistory,
  onOpenAnalytics,
  onOpenSettings,
}: DashboardScreenProps) {
  const {
    calendarService,
    sessionReadModelService,
    workoutSessionService,
    templateLibraryService,
  } = useAppServices();
  const { colors, scheme } = useTheme();
  const plate = usePlatePalette();

  const today = referenceDate ?? toLocalCivilDate();
  const [data, setData] = useState<DashboardState | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchDashboard = useCallback(async (): Promise<DashboardState> => {
    const [weekView, indicators, history, activeSession] = await Promise.all([
      calendarService.getWeekView(today),
      sessionReadModelService.getDashboardIndicators(today),
      sessionReadModelService.listHistory({ statuses: ['COMPLETED'] }),
      workoutSessionService.getActiveInProgressSessionView(),
    ]);

    const sortedRecent = [...history]
      .sort(
        (a, b) =>
          b.session.sessionDate.localeCompare(a.session.sessionDate) ||
          (b.session.completedAt ?? b.session.startedAt).localeCompare(
            a.session.completedAt ?? a.session.startedAt,
          ),
      )
      .slice(0, 3);

    let nextPlanned: DashboardState['nextPlanned'] = null;
    if (!activeSession) {
      const candidateDay = weekView.days.find(
        (day) =>
          day.date >= today && day.plannedWorkouts.length > 0 && day.completedSessionsCount === 0,
      );
      const firstPlanned = candidateDay?.plannedWorkouts[0];
      if (candidateDay && firstPlanned) {
        const details = await templateLibraryService.getTemplateDetails(firstPlanned.templateId);
        nextPlanned = {
          date: candidateDay.date,
          templateId: firstPlanned.templateId,
          templateTitle: firstPlanned.templateTitle,
          details,
        };
      }
    }

    return {
      weekView,
      indicators,
      recentHistory: sortedRecent,
      activeSession,
      nextPlanned,
    };
  }, [
    calendarService,
    sessionReadModelService,
    workoutSessionService,
    templateLibraryService,
    today,
  ]);

  useEffect(() => {
    let active = true;
    fetchDashboard()
      .then((result) => {
        if (active) {
          setData(result);
          setErrorMessage(null);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setErrorMessage(
            isAppError(error) ? error.userMessage : 'Não foi possível carregar o resumo do diário.',
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [fetchDashboard, refreshTick]);

  const handleRetry = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const result = await fetchDashboard();
      setData(result);
    } catch (error) {
      setErrorMessage(
        isAppError(error) ? error.userMessage : 'Não foi possível carregar o resumo do diário.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleStartPlanned = async () => {
    if (!data?.nextPlanned) {
      return;
    }
    setStarting(true);
    setErrorMessage(null);
    try {
      const started = await workoutSessionService.startSessionFromTemplate({
        templateId: data.nextPlanned.templateId,
        sessionDate: today,
      });
      onOpenActiveSession(started.session.id);
    } catch (error) {
      setErrorMessage(
        isAppError(error) ? error.userMessage : 'Não foi possível iniciar o treino programado.',
      );
    } finally {
      setStarting(false);
    }
  };

  const stripDays: readonly WeekStripDay[] = data
    ? data.weekView.days.map((day) => ({
        date: day.date,
        state: mapBadgeToStripState(day.badge),
      }))
    : [];

  const completedInWeek = data?.weekView.periodSummary.completedSessionsCount ?? 0;
  const remainingPlannedInWeek = data
    ? data.weekView.days.filter(
        (day) =>
          day.date >= today && day.plannedWorkouts.length > 0 && day.completedSessionsCount === 0,
      ).length
    : 0;
  const weekTotalTarget = completedInWeek + remainingPlannedInWeek;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={[readableContentStyle, styles.content]}>
        <View style={styles.headerRow}>
          <BrandMarkSvg size={38} />
          <View style={styles.headerText}>
            <Text style={[styles.dateText, { color: colors.textSecondary }]}>
              {formatWeekdayWithDatePtBr(today)}
            </Text>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>
              EvoluSet
            </Text>
            <Text style={[styles.dateText, { color: colors.textSecondary }]}>
              Seu treino. Sua evolução.
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Abrir configurações"
            onPress={onOpenSettings}
            style={({ pressed }) => [
              styles.iconBtn,
              {
                backgroundColor: colors.surfaceElevated,
              },
              pressed ? styles.pressed : null,
            ]}
          >
            <AppIcon name="settings" size={20} color={colors.textPrimary} />
          </Pressable>
        </View>

        {errorMessage ? (
          <View
            style={[
              styles.errorBanner,
              { backgroundColor: colors.dangerSurface, borderColor: colors.danger },
            ]}
          >
            <Text accessibilityRole="alert" style={[styles.errorText, { color: colors.danger }]}>
              {errorMessage}
            </Text>
            <AppButton
              label="Tentar novamente"
              variant="secondary"
              compact
              onPress={() => {
                void handleRetry();
              }}
            />
          </View>
        ) : null}

        {loading && !data ? (
          <AppCard>
            <View style={styles.loadingBox}>
              <ActivityIndicator color={colors.primary} />
              <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
                Carregando seu diário local...
              </Text>
            </View>
          </AppCard>
        ) : null}

        {data ? (
          <>
            <View style={styles.weekStripWrap}>
              <WeekStrip days={stripDays} today={today} onSelectDate={() => onOpenCalendar()} />
            </View>

            <View style={styles.metricsRow}>
              <View style={styles.heroMetricBlock}>
                <View style={styles.heroCounterRow}>
                  <Text style={[styles.heroNumber, { color: colors.textPrimary }]}>
                    {completedInWeek}
                    <Text style={[styles.heroSubNumber, { color: colors.textSecondary }]}>
                      /{weekTotalTarget}
                    </Text>
                  </Text>
                  <Text style={[styles.heroCaption, { color: colors.textSecondary }]}>
                    treinos nesta semana
                  </Text>
                </View>
              </View>
              <View style={styles.sideMetric}>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Volume</Text>
                <Figure
                  value={formatVolume(
                    data.indicators.volumeByUnit.kg,
                    data.indicators.volumeByUnit.lb,
                  )}
                  size={22}
                />
              </View>
              <View style={styles.sideMetric}>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Séries</Text>
                <Figure value={String(data.indicators.totalCompletedSets)} size={22} />
              </View>
            </View>

            <View
              testID="dashboard-hero-plate"
              style={[
                styles.plateCard,
                { backgroundColor: plate.surface },
                getCardElevation(scheme),
              ]}
            >
              {data.activeSession ? (
                <>
                  <View style={styles.plateTopRow}>
                    <Text style={[styles.plateMuted, { color: plate.muted }]}>
                      Treino em andamento
                    </Text>
                    <Text style={[styles.plateAccent, { color: plate.accent }]}>
                      {data.activeSession.completedSetsCount} de {data.activeSession.totalSetsCount}{' '}
                      séries
                    </Text>
                  </View>
                  <Text style={[styles.plateTitle, { color: plate.ink }]}>
                    {data.activeSession.session.workoutTitleSnapshot}
                  </Text>
                  <AppButton
                    label="Continuar treino"
                    variant="plate"
                    icon="play"
                    fullWidth
                    onPress={() => onOpenActiveSession(data.activeSession!.session.id)}
                  />
                </>
              ) : data.nextPlanned ? (
                <>
                  <View style={styles.plateTopRow}>
                    <Text style={[styles.plateMuted, { color: plate.muted }]}>Próximo treino</Text>
                    <Text style={[styles.plateAccent, { color: plate.accent }]}>
                      {data.nextPlanned.date === today
                        ? 'HOJE'
                        : data.nextPlanned.date.slice(5).split('-').reverse().join('/')}
                    </Text>
                  </View>
                  <Text style={[styles.plateTitle, { color: plate.ink }]}>
                    {data.nextPlanned.templateTitle}
                  </Text>
                  {data.nextPlanned.details ? (
                    <View style={styles.plateExercises}>
                      {data.nextPlanned.details.exercises.slice(0, 3).map((entry, idx) => (
                        <View
                          key={entry.exercise.id}
                          style={[
                            styles.plateExerciseRow,
                            idx > 0
                              ? { borderTopWidth: hairline, borderTopColor: plate.line }
                              : null,
                          ]}
                        >
                          <Text style={[styles.plateExerciseName, { color: plate.ink }]}>
                            {entry.exercise.exerciseNameSnapshot}
                          </Text>
                          <Text style={[styles.plateExerciseMeta, { color: plate.muted }]}>
                            {entry.sets.length} série(s)
                          </Text>
                          <SetTokens
                            sets={entry.sets.map((setEntry) => ({
                              reps:
                                setEntry.latestReference?.latestReps ?? setEntry.set.initialReps,
                              load:
                                setEntry.latestReference?.latestLoad ?? setEntry.set.initialLoad,
                              unit: setEntry.latestReference?.loadUnit ?? setEntry.set.loadUnit,
                            }))}
                            tone={{ fill: plate.fill, ink: plate.ink, muted: plate.muted }}
                            max={1}
                          />
                        </View>
                      ))}
                      {data.nextPlanned.details.exercises.length > 3 ? (
                        <Text style={[styles.plateMuted, { color: plate.muted }]}>
                          e mais {data.nextPlanned.details.exercises.length - 3} exercício(s)
                        </Text>
                      ) : null}
                    </View>
                  ) : null}
                  <AppButton
                    label={starting ? 'Iniciando...' : 'Iniciar treino'}
                    variant="plate"
                    icon="play"
                    disabled={starting}
                    fullWidth
                    onPress={() => {
                      void handleStartPlanned();
                    }}
                  />
                </>
              ) : (
                <>
                  <Text style={[styles.plateMuted, { color: plate.muted }]}>Próximo treino</Text>
                  <Text style={[styles.plateTitle, { color: plate.ink }]}>Nada programado</Text>
                  <Text style={[styles.plateMuted, { color: plate.muted }]}>
                    Inicie uma sessão livre ou escolha um dos seus modelos salvos.
                  </Text>
                  <AppButton
                    label="Registrar treino"
                    variant="plate"
                    icon="plus"
                    fullWidth
                    onPress={() => onOpenStartWorkout({ date: today })}
                  />
                </>
              )}
            </View>

            <View style={styles.quickActions}>
              <View style={styles.quickActionHalf}>
                <AppButton
                  label="Registrar treino"
                  variant="secondary"
                  icon="plus"
                  compact
                  fullWidth
                  onPress={() => onOpenStartWorkout({ date: today })}
                />
              </View>
              <View style={styles.quickActionHalf}>
                <AppButton
                  label="Ver evolução"
                  variant="secondary"
                  icon="chart"
                  compact
                  fullWidth
                  onPress={onOpenAnalytics}
                />
              </View>
            </View>

            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <View>
                  <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                    Últimas atividades
                  </Text>
                  <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
                    {data.indicators.totalCompletedSessions === 1
                      ? '1 sessão concluída'
                      : `${data.indicators.totalCompletedSessions} sessões concluídas`}
                  </Text>
                </View>
                {data.indicators.totalCompletedSessions > 0 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Histórico"
                    onPress={onOpenHistory}
                    style={({ pressed }) => [styles.seeAllBtn, pressed ? styles.pressed : null]}
                  >
                    <Text style={[styles.seeAllText, { color: colors.textPrimary }]}>Ver tudo</Text>
                    <AppIcon name="chevronRight" size={14} color={colors.textPrimary} />
                  </Pressable>
                ) : null}
              </View>

              {data.recentHistory.length === 0 ? (
                <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
                  Seus treinos concluídos com check-in aparecem aqui. Nenhuma atividade registrada
                  ainda.
                </Text>
              ) : (
                <View>
                  {data.recentHistory.map((entry, idx) => (
                    <Pressable
                      key={entry.session.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Abrir ${entry.session.workoutTitleSnapshot} de ${entry.session.sessionDate}`}
                      onPress={() => onOpenSessionDetail(entry.session.id)}
                      style={({ pressed }) => [
                        styles.activityRow,
                        idx > 0
                          ? { borderTopWidth: hairline, borderTopColor: colors.surfaceBorder }
                          : null,
                        pressed ? styles.pressed : null,
                      ]}
                    >
                      <DateBlock date={entry.session.sessionDate} />
                      <View style={styles.activityBody}>
                        <Text style={[styles.activityTitle, { color: colors.textPrimary }]}>
                          {entry.session.workoutTitleSnapshot}
                        </Text>
                        <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
                          {entry.exerciseCount} exercício(s) · {entry.completedSetCount} série(s)
                        </Text>
                      </View>
                      <Figure
                        value={String(
                          Math.round(
                            entry.volumeByUnit.lb > 0 && entry.volumeByUnit.kg === 0
                              ? entry.volumeByUnit.lb
                              : entry.volumeByUnit.kg,
                          ),
                        )}
                        unit={
                          entry.volumeByUnit.lb > 0 && entry.volumeByUnit.kg === 0 ? 'lb' : 'kg'
                        }
                        size={20}
                      />
                      <AppIcon name="chevronRight" size={14} color={colors.textSecondary} />
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    padding: spacing.margin,
    gap: spacing.md,
    paddingBottom: TAB_BAR_CLEARANCE,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
  },
  headerText: {
    flex: 1,
  },
  dateText: {
    fontSize: typography.bodySize,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  iconBtn: {
    width: touchTargets.minSize,
    height: touchTargets.minSize,
    borderRadius: radii.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekStripWrap: {
    marginHorizontal: -spacing.xs,
  },
  pressed: {
    opacity: 0.72,
  },
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
    paddingHorizontal: spacing.xs,
    marginTop: spacing.xs,
  },
  heroMetricBlock: {
    flex: 1,
  },
  heroCounterRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
  },
  heroNumber: {
    fontFamily: fonts.displayBlack,
    fontSize: 64,
    lineHeight: 68,
    fontVariant: ['tabular-nums'],
  },
  heroSubNumber: {
    fontFamily: fonts.display,
    fontSize: 34,
  },
  heroCaption: {
    flex: 1,
    fontSize: typography.bodySize,
  },
  sideMetric: {
    alignItems: 'flex-end',
    gap: 2,
  },
  metricLabel: {
    fontSize: typography.captionSize,
  },
  plateCard: {
    borderRadius: radii.hero,
    padding: spacing.margin,
    gap: spacing.item,
    marginTop: spacing.sm,
  },
  plateTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  plateMuted: {
    fontSize: typography.bodySize,
  },
  plateAccent: {
    fontFamily: fonts.display,
    fontSize: 17,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  plateTitle: {
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 38,
    textTransform: 'uppercase',
  },
  plateExercises: {
    gap: 0,
  },
  plateExerciseRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 40,
    gap: spacing.sm,
  },
  plateExerciseName: {
    flex: 1,
    fontSize: typography.bodySize,
  },
  plateExerciseMeta: {
    fontSize: typography.captionSize,
  },
  quickActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  quickActionHalf: {
    flex: 1,
  },
  section: {
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  sectionTitle: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 28,
    textTransform: 'uppercase',
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: touchTargets.minSize,
    paddingLeft: spacing.md,
  },
  seeAllText: {
    fontSize: typography.bodySize,
    fontWeight: '600',
  },
  mutedText: {
    fontSize: typography.captionSize,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.item,
    paddingVertical: spacing.sm + 2,
    minHeight: 64,
  },
  activityBody: {
    flex: 1,
    gap: 2,
  },
  activityTitle: {
    fontSize: typography.itemTitleSize,
    fontWeight: '600',
  },
  errorBanner: {
    borderWidth: 1,
    borderRadius: radii.control,
    padding: spacing.item,
    gap: spacing.sm,
  },
  errorText: {
    fontSize: typography.captionSize,
    fontWeight: '600',
  },
});
