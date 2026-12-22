import { useEffect, useState, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppServices } from '@/bootstrap';
import { AppButton, AppCard, ChipSelector, EmptyState, ScreenHeader } from '@/components';
import { formatCivilDatePtBr, isAppError } from '@/domain';
import type { DashboardIndicators, SessionHistoryEntry, WorkoutSessionStatus } from '@/domain';
import { radii, spacing, typography, useThemeColors } from '@/theme';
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
      <ScrollView contentContainerStyle={styles.content}>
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

        <ChipSelector
          options={FILTER_OPTIONS}
          selectedValue={filter}
          onSelect={setFilter}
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
                <Text style={styles.cardTitle}>{entry.session.workoutTitleSnapshot}</Text>
                <Text style={styles.statusBadge}>
                  {entry.session.status === 'COMPLETED'
                    ? 'Concluído'
                    : entry.session.status === 'IN_PROGRESS'
                      ? 'Em andamento'
                      : 'Interrompido'}
                </Text>
              </View>
              <Text style={styles.meta}>
                {`${formatCivilDatePtBr(entry.session.sessionDate)} às ${entry.session.localStartTime} · ${entry.session.creationType === 'FREE' ? 'Livre' : 'Modelo'}`}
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
      padding: spacing.md,
      gap: spacing.md,
      paddingBottom: spacing.xl,
    },
    indicatorTitle: {
      color: colors.textPrimary,
      fontSize: typography.bodySize,
      fontWeight: '700',
    },
    indicatorLine: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
    },
    cardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: spacing.sm,
    },
    cardTitle: {
      flex: 1,
      color: colors.textPrimary,
      fontSize: typography.bodySize,
      fontWeight: '700',
    },
    statusBadge: {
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
