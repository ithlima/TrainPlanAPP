import { useEffect, useState, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppServices } from '@/bootstrap';
import {
  AppButton,
  AppCard,
  DateBlock,
  EmptyState,
  Figure,
  ScreenHeader,
  SegmentedControl,
} from '@/components';
import { formatCivilDatePtBr, isAppError } from '@/domain';
import type { DashboardIndicators, SessionHistoryEntry, WorkoutSessionStatus } from '@/domain';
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

type StatusFilter = 'COMPLETED' | 'INTERRUPTED' | 'ALL';

const FILTER_OPTIONS: readonly { readonly value: StatusFilter; readonly label: string }[] = [
  { value: 'COMPLETED', label: 'Concluídos' },
  { value: 'INTERRUPTED', label: 'Interrompidos' },
  { value: 'ALL', label: 'Todos' },
];

export interface SessionsHistoryScreenProps {
  readonly refreshTick?: number;
  readonly onOpenSession: (sessionId: string) => void;
  readonly onStartWorkout: () => void;
  readonly onOpenAnalytics?: () => void;
  readonly onBack?: () => void;
}

export function SessionsHistoryScreen({
  refreshTick = 0,
  onOpenSession,
  onStartWorkout,
  onOpenAnalytics,
  onBack,
}: SessionsHistoryScreenProps) {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { sessionReadModelService } = useAppServices();
  const [filter, setFilter] = useState<StatusFilter>('COMPLETED');
  const [entries, setEntries] = useState<SessionHistoryEntry[]>([]);
  const [indicators, setIndicators] = useState<DashboardIndicators | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const statuses: readonly WorkoutSessionStatus[] =
      filter === 'ALL' ? ['COMPLETED', 'INTERRUPTED', 'IN_PROGRESS'] : [filter];
    Promise.all([
      sessionReadModelService.listHistory({ statuses }),
      sessionReadModelService.getDashboardIndicators(),
    ])
      .then(([historyList, summary]) => {
        if (active) {
          setEntries(historyList);
          setIndicators(summary);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setFeedbackError(
            isAppError(error) ? error.userMessage : 'Não foi possível carregar o histórico.',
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
  }, [sessionReadModelService, filter, refreshTick]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={[readableContentStyle, styles.content]}>
        <ScreenHeader
          title="Histórico de treinos"
          subtitle="Sessões concluídas e indicadores consolidados localmente."
          onBack={onBack}
        />

        <AppButton label="+ Registrar treino" onPress={onStartWorkout} fullWidth />
        {onOpenAnalytics ? (
          <AppButton
            label="Ver gráficos e análise de desempenho"
            variant="secondary"
            onPress={onOpenAnalytics}
            fullWidth
          />
        ) : null}

        {indicators ? (
          <AppCard>
            <Text style={styles.indicatorTitle}>Indicadores</Text>
            <Text style={styles.indicatorLine}>
              {`Concluídos: ${indicators.totalCompletedSessions} · Últimos 7 dias: ${indicators.completedLast7Days}`}
            </Text>
            <Text style={styles.indicatorLine}>
              {`Séries concluídas: ${indicators.totalCompletedSets} · Volume: ${indicators.volumeByUnit.kg} kg / ${indicators.volumeByUnit.lb} lb`}
            </Text>
          </AppCard>
        ) : null}

        <SegmentedControl
          options={FILTER_OPTIONS}
          value={filter}
          onChange={setFilter}
          accessibilityGroupLabel="Filtrar histórico por status"
        />

        {feedbackError ? (
          <View style={styles.errorBanner}>
            <Text accessibilityRole="alert" style={styles.errorText}>
              {feedbackError}
            </Text>
          </View>
        ) : null}

        {!loading && entries.length === 0 ? (
          <EmptyState
            title="Nenhuma sessão encontrada"
            description="Registre um treino livre ou a partir de um modelo para iniciar seu histórico."
            actionLabel="Registrar treino"
            onAction={onStartWorkout}
          />
        ) : (
          entries.map((entry) => (
            <AppCard key={entry.session.id}>
              <View style={styles.cardHeader}>
                <DateBlock date={entry.session.sessionDate} />
                <View style={styles.sessionInfo}>
                  <Text style={styles.cardTitle}>{entry.session.workoutTitleSnapshot}</Text>
                  <Text style={styles.meta}>
                    {`${formatCivilDatePtBr(entry.session.sessionDate)} às ${entry.session.localStartTime} · ${entry.session.creationType === 'FREE' ? 'Livre' : 'Modelo'}`}
                  </Text>
                </View>
                <Figure value={String(Math.round(entry.volumeByUnit.kg))} unit="kg" size={20} />
              </View>
              <Text style={styles.statusBadge}>
                {entry.session.status === 'COMPLETED'
                  ? 'Concluído'
                  : entry.session.status === 'IN_PROGRESS'
                    ? 'Em andamento'
                    : 'Interrompido'}
              </Text>
              <Text style={styles.meta}>
                {`${entry.exerciseCount} exercício(s) · ${entry.completedSetCount} série(s) concluída(s) · ${entry.volumeByUnit.kg} kg`}
              </Text>
              <AppButton
                label={entry.session.status === 'IN_PROGRESS' ? 'Retomar' : 'Abrir detalhes'}
                variant="secondary"
                compact
                onPress={() => onOpenSession(entry.session.id)}
              />
            </AppCard>
          ))
        )}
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
    indicatorTitle: {
      color: colors.textPrimary,
      fontFamily: fonts.display,
      fontSize: 18,
      textTransform: 'uppercase',
    },
    indicatorLine: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
    },
    cardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: spacing.item,
    },
    sessionInfo: {
      flex: 1,
      gap: 2,
    },
    cardTitle: {
      color: colors.textPrimary,
      fontSize: typography.itemTitleSize,
      fontWeight: '700',
    },
    statusBadge: {
      alignSelf: 'flex-start',
      backgroundColor: colors.accentSoft,
      color: colors.primary,
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radii.full,
      fontSize: typography.captionSize - 1,
      fontWeight: '700',
      overflow: 'hidden',
    },
    meta: {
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
