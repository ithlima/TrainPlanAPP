import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppServices } from '@/bootstrap';
import { AppButton, AppCard, AppIcon, BrandMarkSvg, StatusPill, WeekStrip } from '@/components';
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
  getCardElevation,
  radii,
  spacing,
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
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <BrandMarkSvg size={44} />
          <View style={styles.headerText}>
            <Text style={[styles.dateText, { color: colors.textSecondary }]}>
              {formatWeekdayWithDatePtBr(today)}
            </Text>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>
              AcadMarjor
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Abrir configurações"
            onPress={onOpenSettings}
            style={({ pressed }) => [
              styles.iconBtn,
              {
                backgroundColor: colors.surface,
                borderColor: colors.surfaceBorder,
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
            <AppCard>
              <WeekStrip days={stripDays} today={today} onSelectDate={() => onOpenCalendar()} />
            </AppCard>

            <View style={styles.metricsRow}>
              <View style={styles.heroMetricBlock}>
                <Text style={[styles.heroNumber, { color: colors.textPrimary }]}>
                  {completedInWeek}
                  <Text style={[styles.heroSubNumber, { color: colors.textSecondary }]}>
                    /{weekTotalTarget}
                  </Text>
                </Text>
                <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
                  treinos nesta semana
                </Text>
              </View>
              <View style={styles.sideMetric}>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>
                  Séries (total)
                </Text>
                <Text style={[styles.metricValue, { color: colors.textPrimary }]}>
                  {data.indicators.totalCompletedSets}
                </Text>
              </View>
              <View style={styles.sideMetric}>
                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>
                  Volume total
                </Text>
                <Text style={[styles.metricValue, { color: colors.textPrimary }]}>
                  {formatVolume(data.indicators.volumeByUnit.kg, data.indicators.volumeByUnit.lb)}
                </Text>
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
                            idx > 0 ? { borderTopWidth: 1, borderTopColor: plate.line } : null,
                          ]}
                        >
                          <Text style={[styles.plateExerciseName, { color: plate.ink }]}>
                            {entry.exercise.exerciseNameSnapshot}
                          </Text>
                          <Text style={[styles.plateExerciseMeta, { color: plate.muted }]}>
                            {entry.sets.length} série(s)
                          </Text>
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
                  compact
                  fullWidth
                  onPress={() => onOpenStartWorkout({ date: today })}
                />
              </View>
              <View style={styles.quickActionHalf}>
                <AppButton
                  label="Ver evolução"
                  variant="secondary"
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
                  <AppButton label="Histórico" variant="ghost" compact onPress={onOpenHistory} />
                ) : null}
              </View>

              {data.recentHistory.length === 0 ? (
                <AppCard>
                  <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
                    Seus treinos concluídos com check-in aparecem aqui. Nenhuma atividade registrada
                    ainda.
                  </Text>
                </AppCard>
              ) : (
                <AppCard>
                  {data.recentHistory.map((entry, idx) => (
                    <Pressable
                      key={entry.session.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Abrir ${entry.session.workoutTitleSnapshot} de ${entry.session.sessionDate}`}
                      onPress={() => onOpenSessionDetail(entry.session.id)}
                      style={({ pressed }) => [
                        styles.activityRow,
                        idx > 0
                          ? { borderTopWidth: 1, borderTopColor: colors.surfaceBorder }
                          : null,
                        pressed ? styles.pressed : null,
                      ]}
                    >
                      <View style={styles.activityBody}>
                        <Text style={[styles.activityTitle, { color: colors.textPrimary }]}>
                          {entry.session.workoutTitleSnapshot}
                        </Text>
                        <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
                          {entry.session.sessionDate} · {entry.exerciseCount} exercício(s) ·{' '}
                          {entry.completedSetCount} série(s)
                        </Text>
                      </View>
                      <StatusPill
                        label={entry.session.creationType === 'FREE' ? 'Livre' : 'Modelo'}
                        tone="primary"
                      />
                    </Pressable>
                  ))}
                </AppCard>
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
    paddingBottom: spacing.pause,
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
    fontSize: typography.captionSize,
  },
  title: {
    fontSize: typography.titleSize,
    fontWeight: '900',
  },
  iconBtn: {
    width: touchTargets.minSize,
    height: touchTargets.minSize,
    borderRadius: radii.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
  },
  heroMetricBlock: {
    flex: 1,
  },
  heroNumber: {
    fontSize: 44,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    lineHeight: 48,
  },
  heroSubNumber: {
    fontSize: 26,
    fontWeight: '700',
  },
  sideMetric: {
    alignItems: 'flex-end',
    gap: 2,
  },
  metricLabel: {
    fontSize: typography.captionSize - 1,
  },
  metricValue: {
    fontSize: typography.bodySize + 1,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  plateCard: {
    borderRadius: radii.hero,
    padding: spacing.margin,
    gap: spacing.item,
  },
  plateTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  plateMuted: {
    fontSize: typography.captionSize,
  },
  plateAccent: {
    fontSize: typography.captionSize,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  plateTitle: {
    fontSize: typography.titleSize - 2,
    fontWeight: '900',
  },
  plateExercises: {
    gap: 0,
  },
  plateExerciseRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 38,
    gap: spacing.sm,
  },
  plateExerciseName: {
    flex: 1,
    fontSize: typography.bodySize,
    fontWeight: '600',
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
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: typography.headingSize,
    fontWeight: '800',
  },
  mutedText: {
    fontSize: typography.captionSize,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    minHeight: touchTargets.minSize,
  },
  activityBody: {
    flex: 1,
    gap: 2,
  },
  activityTitle: {
    fontSize: typography.itemTitleSize - 1,
    fontWeight: '700',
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
