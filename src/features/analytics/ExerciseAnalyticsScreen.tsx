import { useCallback, useEffect, useState, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppServices } from '@/bootstrap';
import {
  AppButton,
  AppCard,
  ChipSelector,
  DateBlock,
  EmptyState,
  Figure,
  ScreenHeader,
  SetTokens,
} from '@/components';
import { ANALYTICS_PERIOD_OPTIONS, isAppError } from '@/domain';
import type {
  AnalyticsPeriod,
  AnalyticsUnitMode,
  ExercisePerformanceView,
  MetricDelta,
  UpdateProgressionSettingsInput,
} from '@/domain';
import { fonts, radii, readableContentStyle, spacing, typography, useThemeColors } from '@/theme';
import type { ColorPalette } from '@/theme';

import { ProgressionCard } from './ProgressionCard';
import { SvgBarChart } from './SvgBarChart';
import { SvgLineChart } from './SvgLineChart';

function formatDelta(delta: MetricDelta, unit = ''): string {
  const sign = delta.absoluteDelta > 0 ? '+' : '';
  const unitSuffix = unit ? ` ${unit}` : '';
  const pct =
    delta.percentageDelta === null
      ? 'N/D'
      : `${delta.percentageDelta > 0 ? '+' : ''}${delta.percentageDelta}%`;
  return `${sign}${delta.absoluteDelta}${unitSuffix} (${pct})`;
}

export interface ExerciseAnalyticsScreenProps {
  readonly exerciseId: string;
  readonly onBack?: () => void;
  readonly referenceDate?: string;
}

export function ExerciseAnalyticsScreen({
  exerciseId,
  onBack,
  referenceDate,
}: ExerciseAnalyticsScreenProps) {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { performanceAnalysisService } = useAppServices();
  const [period, setPeriod] = useState<AnalyticsPeriod>('ALL');
  const [unitMode, setUnitMode] = useState<AnalyticsUnitMode>('CONVERT_TO_DEFAULT');
  const [compareAId, setCompareAId] = useState<string | undefined>(undefined);
  const [compareBId, setCompareBId] = useState<string | undefined>(undefined);
  const [view, setView] = useState<ExercisePerformanceView | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadAnalysis = useCallback(async () => {
    try {
      const result = await performanceAnalysisService.getExerciseAnalysis(exerciseId, {
        period,
        unitMode,
        compareSessionAId: compareAId,
        compareSessionBId: compareBId,
        referenceDate,
      });
      setView(result);
      setErrorMessage(null);
    } catch (error) {
      setErrorMessage(
        isAppError(error) ? error.userMessage : 'Não foi possível carregar a análise do exercício.',
      );
    } finally {
      setLoading(false);
    }
  }, [
    performanceAnalysisService,
    exerciseId,
    period,
    unitMode,
    compareAId,
    compareBId,
    referenceDate,
  ]);

  useEffect(() => {
    let active = true;
    performanceAnalysisService
      .getExerciseAnalysis(exerciseId, {
        period,
        unitMode,
        compareSessionAId: compareAId,
        compareSessionBId: compareBId,
        referenceDate,
      })
      .then((result) => {
        if (active) {
          setView(result);
          setErrorMessage(null);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setErrorMessage(
            isAppError(error)
              ? error.userMessage
              : 'Não foi possível carregar a análise do exercício.',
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
  }, [
    performanceAnalysisService,
    exerciseId,
    period,
    unitMode,
    compareAId,
    compareBId,
    referenceDate,
  ]);

  const handleSaveSettings = async (input: UpdateProgressionSettingsInput) => {
    await performanceAnalysisService.updateProgressionSettings(exerciseId, input);
    await loadAnalysis();
  };

  const handleDismiss = async (signature: string) => {
    await performanceAnalysisService.dismissCurrentSuggestion(exerciseId, signature);
    await loadAnalysis();
  };

  const handleRestore = async () => {
    await performanceAnalysisService.restoreDismissedSuggestion(exerciseId);
    await loadAnalysis();
  };

  const unitModeOptions: readonly { readonly value: AnalyticsUnitMode; readonly label: string }[] =
    [
      { value: 'CONVERT_TO_DEFAULT', label: `Converter (${view?.settings.loadUnit ?? 'kg'})` },
      { value: 'FILTER_DEFAULT_ONLY', label: `Somente ${view?.settings.loadUnit ?? 'kg'}` },
      { value: 'KG', label: 'Tudo kg' },
      { value: 'LB', label: 'Tudo lb' },
    ];

  const sessionSelectorOptions =
    view?.filteredSessions.map((session) => ({
      value: session.sessionId,
      label: `${session.sessionDate} (${session.maxLoad} ${view.activeUnit})`,
    })) ?? [];

  const activeUnit = view?.activeUnit ?? 'kg';

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={[readableContentStyle, styles.content]}>
        <ScreenHeader
          title={view?.exercise.name ?? 'Análise do exercício'}
          subtitle={
            view
              ? `${view.exercise.muscleGroup} · ${view.exercise.equipment}`
              : 'Carregando histórico e indicadores...'
          }
          onBack={onBack}
        />

        {errorMessage ? (
          <View style={styles.errorBanner}>
            <Text accessibilityRole="alert" style={styles.errorText}>
              {errorMessage}
            </Text>
          </View>
        ) : null}

        {loading && !view ? (
          <AppCard>
            <Text style={styles.mutedText}>Calculando métricas locais...</Text>
          </AppCard>
        ) : null}

        {view ? (
          <>
            {view.personalRecords.bestLoad ? (
              <View style={styles.heroBestRow}>
                <View style={styles.heroBestLeft}>
                  <Text style={styles.kpiLabel}>Melhor resultado</Text>
                  <View style={styles.heroBestFigureRow}>
                    <Text style={styles.heroBestNumber}>
                      {String(view.personalRecords.bestLoad.value).replace('.', ',')}
                    </Text>
                    <Text style={styles.heroBestUnit}>
                      {activeUnit} × {view.personalRecords.bestLoad.repsAtBestLoad}
                    </Text>
                  </View>
                  <Text style={styles.kpiSub}>{view.personalRecords.bestLoad.sessionDate}</Text>
                </View>
                <View style={styles.heroBestRight}>
                  <Text style={styles.kpiLabel}>Sessões</Text>
                  <Figure value={String(view.totalCompletedSessionsAllTime)} size={28} />
                </View>
              </View>
            ) : null}

            <AppCard>
              <Text style={styles.sectionTitle}>Período analisado</Text>
              <ChipSelector
                options={ANALYTICS_PERIOD_OPTIONS}
                selectedValue={period}
                onSelect={(next) => {
                  setPeriod(next);
                  setCompareAId(undefined);
                  setCompareBId(undefined);
                }}
                accessibilityGroupLabel="Filtrar período de análise"
              />
              {view.hasMixedUnits ? (
                <View style={styles.mixedUnitBox}>
                  <Text style={styles.mixedUnitText}>
                    Foram encontrados registros em unidades diferentes (kg e lb). Escolha como
                    compará-los:
                  </Text>
                  <ChipSelector
                    options={unitModeOptions}
                    selectedValue={unitMode}
                    onSelect={setUnitMode}
                    accessibilityGroupLabel="Modo de comparabilidade de unidades"
                  />
                </View>
              ) : null}
            </AppCard>

            <AppCard testID="personal-records-card">
              <Text style={styles.sectionTitle}>Melhores resultados (PRs)</Text>
              <View style={styles.kpiGrid}>
                <View style={styles.kpiCell}>
                  <Text style={styles.kpiLabel}>Melhor carga</Text>
                  <Text style={styles.kpiValue}>
                    {view.personalRecords.bestLoad
                      ? `${view.personalRecords.bestLoad.value} ${activeUnit}`
                      : '—'}
                  </Text>
                  {view.personalRecords.bestLoad ? (
                    <Text style={styles.kpiSub}>
                      {view.personalRecords.bestLoad.repsAtBestLoad} reps ·{' '}
                      {view.personalRecords.bestLoad.sessionDate}
                    </Text>
                  ) : null}
                </View>
                <View style={styles.kpiCell}>
                  <Text style={styles.kpiLabel}>Melhor volume</Text>
                  <Text style={styles.kpiValue}>
                    {view.personalRecords.bestSessionVolume
                      ? `${view.personalRecords.bestSessionVolume.value} ${activeUnit}`
                      : '—'}
                  </Text>
                  {view.personalRecords.bestSessionVolume ? (
                    <Text style={styles.kpiSub}>
                      {view.personalRecords.bestSessionVolume.sessionDate}
                    </Text>
                  ) : null}
                </View>
                <View style={[styles.kpiCell, styles.kpiFull]}>
                  <Text style={styles.kpiLabel}>1RM estimado (Epley)</Text>
                  <Text style={styles.kpiValue}>
                    {view.personalRecords.bestEpley1RM.value !== null
                      ? `${view.personalRecords.bestEpley1RM.value} ${activeUnit}`
                      : view.personalRecords.bestEpley1RM.label}
                  </Text>
                  {view.personalRecords.bestEpley1RM.sessionDate ? (
                    <Text style={styles.kpiSub}>
                      {view.personalRecords.bestEpley1RM.label} ·{' '}
                      {view.personalRecords.bestEpley1RM.sessionDate}
                    </Text>
                  ) : null}
                </View>
              </View>
            </AppCard>

            {view.periodComparison ? (
              <AppCard testID="period-comparison-card">
                <Text style={styles.sectionTitle}>Comparação de períodos</Text>
                <Text style={styles.mutedText}>
                  {view.periodComparison.currentRangeLabel} vs.{' '}
                  {view.periodComparison.previousRangeLabel}
                </Text>
                <View style={styles.compareRow}>
                  <Text style={styles.compareLabel}>Volume total</Text>
                  <Text style={styles.compareValue}>
                    {formatDelta(view.periodComparison.volumeDelta, activeUnit)}
                  </Text>
                </View>
                <View style={styles.compareRow}>
                  <Text style={styles.compareLabel}>Maior carga</Text>
                  <Text style={styles.compareValue}>
                    {formatDelta(view.periodComparison.maxLoadDelta, activeUnit)}
                  </Text>
                </View>
                <View style={styles.compareRow}>
                  <Text style={styles.compareLabel}>Sessões concluídas</Text>
                  <Text style={styles.compareValue}>
                    {view.periodComparison.current.sessionCount} vs.{' '}
                    {view.periodComparison.previous.sessionCount}
                  </Text>
                </View>
              </AppCard>
            ) : null}

            <AppCard>
              <SvgLineChart
                title={`Evolução da carga (${activeUnit})`}
                points={view.chartSeries.loadEvolution}
                referencePoints={view.chartSeries.bestLoadProgression}
                unitLabel={activeUnit}
                strokeColor={colors.primary}
                referenceColor={colors.success}
                testID="chart-load-evolution"
              />
              <Text style={styles.chartCaption}>
                Linha tracejada verde indica o recorde acumulado (melhor carga registrada até cada
                data).
              </Text>
            </AppCard>

            <AppCard>
              <SvgLineChart
                title="Evolução das repetições (total por sessão)"
                points={view.chartSeries.repsEvolution}
                unitLabel="reps"
                strokeColor={colors.success}
                testID="chart-reps-evolution"
              />
            </AppCard>

            <AppCard>
              <SvgBarChart
                title={`Volume total por sessão (${activeUnit})`}
                points={view.chartSeries.volumeEvolution}
                unitLabel={activeUnit}
                barColor={colors.warning}
                testID="chart-volume-evolution"
              />
            </AppCard>

            {view.filteredSessions.length >= 2 && view.sessionComparison ? (
              <AppCard testID="session-comparison-card">
                <Text style={styles.sectionTitle}>Comparação entre sessões</Text>
                <Text style={styles.mutedText}>Sessão base (A):</Text>
                <ChipSelector
                  options={sessionSelectorOptions}
                  selectedValue={view.sessionComparison.olderSession.sessionId}
                  onSelect={(id) => setCompareAId(id)}
                  accessibilityGroupLabel="Selecionar sessão base para comparação"
                />
                <Text style={styles.mutedText}>Sessão comparada (B):</Text>
                <ChipSelector
                  options={sessionSelectorOptions}
                  selectedValue={view.sessionComparison.newerSession.sessionId}
                  onSelect={(id) => setCompareBId(id)}
                  accessibilityGroupLabel="Selecionar sessão comparada"
                />
                <View style={styles.divider} />
                <View style={styles.compareRow}>
                  <Text style={styles.compareLabel}>Carga máxima</Text>
                  <Text style={styles.compareValue}>
                    {view.sessionComparison.olderSession.maxLoad} →{' '}
                    {view.sessionComparison.newerSession.maxLoad} {activeUnit} (
                    {formatDelta(view.sessionComparison.maxLoadDelta, activeUnit)})
                  </Text>
                </View>
                <View style={styles.compareRow}>
                  <Text style={styles.compareLabel}>Carga média</Text>
                  <Text style={styles.compareValue}>
                    {view.sessionComparison.olderSession.avgLoad} →{' '}
                    {view.sessionComparison.newerSession.avgLoad} {activeUnit} (
                    {formatDelta(view.sessionComparison.avgLoadDelta, activeUnit)})
                  </Text>
                </View>
                <View style={styles.compareRow}>
                  <Text style={styles.compareLabel}>Repetições totais</Text>
                  <Text style={styles.compareValue}>
                    {view.sessionComparison.olderSession.totalReps} →{' '}
                    {view.sessionComparison.newerSession.totalReps} reps (
                    {formatDelta(view.sessionComparison.totalRepsDelta)})
                  </Text>
                </View>
                <View style={styles.compareRow}>
                  <Text style={styles.compareLabel}>Volume total</Text>
                  <Text style={styles.compareValue}>
                    {view.sessionComparison.olderSession.totalVolume} →{' '}
                    {view.sessionComparison.newerSession.totalVolume} {activeUnit} (
                    {formatDelta(view.sessionComparison.totalVolumeDelta, activeUnit)})
                  </Text>
                </View>
              </AppCard>
            ) : null}

            <ProgressionCard
              progression={view.progression}
              settings={view.settings}
              onSaveSettings={handleSaveSettings}
              onDismiss={handleDismiss}
              onRestore={handleRestore}
            />

            <AppCard testID="exercise-history-card">
              <Text style={styles.sectionTitle}>
                Histórico de sessões concluídas ({view.filteredSessions.length})
              </Text>
              {view.filteredSessions.length === 0 ? (
                <EmptyState
                  title="Sem sessões concluídas neste período"
                  description="Apenas sessões com check-in concluído aparecem no histórico e nos gráficos. Metas planejadas nunca são exibidas como executadas."
                />
              ) : (
                view.filteredSessions
                  .slice()
                  .reverse()
                  .map((session) => (
                    <View key={session.sessionId} style={styles.historySession}>
                      <View style={styles.historyHeader}>
                        <DateBlock date={session.sessionDate} />
                        <View style={styles.historyTitleCol}>
                          <Text style={styles.historyTitle}>
                            {session.sessionDate} · {session.workoutTitleSnapshot}
                          </Text>
                          <Text style={styles.historyMeta}>
                            Máx: {session.maxLoad} {activeUnit} · Volume: {session.totalVolume}{' '}
                            {activeUnit} · Reps: {session.totalReps}
                          </Text>
                        </View>
                        <Text style={styles.originBadge}>
                          {session.creationType === 'FREE' ? 'Livre' : 'Modelo'}
                        </Text>
                      </View>
                      <SetTokens
                        sets={session.normalizedSets.map((set) => ({
                          reps: set.reps,
                          load: set.load,
                          unit: activeUnit,
                        }))}
                      />
                      {session.normalizedSets.map((set) => (
                        <Text
                          key={`${session.sessionId}-s-${set.setNumber}`}
                          style={styles.setLine}
                        >
                          Série {set.setNumber}: {set.load} {activeUnit} × {set.reps} reps
                          {set.originalUnit !== activeUnit
                            ? ` (orig.: ${set.originalLoad} ${set.originalUnit})`
                            : ''}
                        </Text>
                      ))}
                    </View>
                  ))
              )}
              {period !== 'ALL' &&
              view.totalCompletedSessionsAllTime > view.filteredSessions.length ? (
                <AppButton
                  label="Ver todo o período"
                  variant="secondary"
                  compact
                  onPress={() => setPeriod('ALL')}
                />
              ) : null}
            </AppCard>
          </>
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
      padding: spacing.md,
      gap: spacing.md,
      paddingBottom: spacing.xl,
    },
    heroBestRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      gap: spacing.md,
      paddingHorizontal: spacing.xs,
    },
    heroBestLeft: {
      flex: 1,
      gap: 2,
    },
    heroBestFigureRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: spacing.sm,
    },
    heroBestNumber: {
      color: colors.textPrimary,
      fontFamily: fonts.displayBlack,
      fontSize: 52,
      lineHeight: 56,
      fontVariant: ['tabular-nums'],
    },
    heroBestUnit: {
      color: colors.textSecondary,
      fontSize: typography.itemTitleSize,
    },
    heroBestRight: {
      alignItems: 'flex-end',
    },
    historyTitleCol: {
      flex: 1,
      gap: 2,
    },
    sectionTitle: {
      color: colors.textPrimary,
      fontFamily: fonts.display,
      fontSize: 22,
      lineHeight: 26,
      textTransform: 'uppercase',
    },
    mutedText: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
    },
    mixedUnitBox: {
      backgroundColor: colors.warningSurface,
      borderRadius: radii.md,
      padding: spacing.sm,
      gap: spacing.xs,
      marginTop: spacing.xs,
    },
    mixedUnitText: {
      color: colors.warning,
      fontSize: typography.captionSize - 1,
    },
    kpiGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    kpiCell: {
      width: '47%',
      backgroundColor: colors.background,
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: colors.surfaceBorder,
      padding: spacing.sm,
      gap: 2,
    },
    kpiFull: {
      width: '100%',
    },
    kpiLabel: {
      color: colors.textSecondary,
      fontSize: typography.captionSize - 1,
    },
    kpiValue: {
      color: colors.textPrimary,
      fontSize: typography.bodySize + 2,
      fontWeight: '700',
    },
    kpiSub: {
      color: colors.textSecondary,
      fontSize: typography.captionSize - 2,
    },
    compareRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: spacing.sm,
      flexWrap: 'wrap',
    },
    compareLabel: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
      fontWeight: '600',
    },
    compareValue: {
      color: colors.textPrimary,
      fontSize: typography.captionSize,
      fontWeight: '700',
    },
    divider: {
      height: 1,
      backgroundColor: colors.surfaceBorder,
      marginVertical: spacing.xs,
    },
    chartCaption: {
      color: colors.textSecondary,
      fontSize: typography.captionSize - 2,
      fontStyle: 'italic',
    },
    historySession: {
      borderTopWidth: 1,
      borderTopColor: colors.surfaceBorder,
      paddingTop: spacing.sm,
      gap: 3,
    },
    historyHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: spacing.sm,
    },
    historyTitle: {
      flex: 1,
      color: colors.textPrimary,
      fontSize: typography.bodySize,
      fontWeight: '700',
    },
    originBadge: {
      backgroundColor: colors.accentSoft,
      color: colors.primary,
      fontSize: typography.captionSize - 2,
      fontWeight: '700',
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radii.full,
      overflow: 'hidden',
    },
    historyMeta: {
      color: colors.textSecondary,
      fontSize: typography.captionSize - 1,
      fontWeight: '600',
    },
    setLine: {
      color: colors.textPrimary,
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
