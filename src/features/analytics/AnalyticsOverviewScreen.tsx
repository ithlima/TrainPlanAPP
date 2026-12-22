import { useEffect, useState, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppServices } from '@/bootstrap';
import { AppButton, AppCard, AppInput, EmptyState, Figure, ScreenHeader } from '@/components';
import { isAppError } from '@/domain';
import type { ExerciseAnalyticsSummaryItem } from '@/domain';
import { fonts, radii, readableContentStyle, spacing, typography, useThemeColors } from '@/theme';
import type { ColorPalette } from '@/theme';

export interface AnalyticsOverviewScreenProps {
  readonly onBack?: () => void;
  readonly onOpenExercise: (exerciseId: string) => void;
}

export function AnalyticsOverviewScreen({ onBack, onOpenExercise }: AnalyticsOverviewScreenProps) {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { performanceAnalysisService } = useAppServices();
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<ExerciseAnalyticsSummaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    performanceAnalysisService
      .listExercisesAnalyticsOverview(query)
      .then((results) => {
        if (active) {
          setItems(results);
          setErrorMessage(null);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setErrorMessage(
            isAppError(error) ? error.userMessage : 'Não foi possível carregar as análises.',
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
  }, [performanceAnalysisService, query]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={[readableContentStyle, styles.content]}
        keyboardShouldPersistTaps="handled"
      >
        <ScreenHeader
          title="Análise de desempenho"
          subtitle="Consulte gráficos, recordes e sugestões de progressão com base apenas em sessões concluídas."
          onBack={onBack}
        />

        <AppInput
          label="Pesquisar exercício"
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar por nome (ex.: supino, bulgaro)"
        />

        {errorMessage ? (
          <View style={styles.errorBanner}>
            <Text accessibilityRole="alert" style={styles.errorText}>
              {errorMessage}
            </Text>
          </View>
        ) : null}

        {!loading && items.length === 0 ? (
          <EmptyState
            title="Nenhum exercício encontrado"
            description="Cadastre exercícios e conclua sessões de treino para acompanhar sua evolução."
          />
        ) : (
          items.map((item) => (
            <AppCard key={item.exercise.id}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>{item.exercise.name}</Text>
                <Text style={styles.countBadge}>{item.completedSessionCount} sessão(ões)</Text>
              </View>
              <Text style={styles.cardMeta}>
                {item.exercise.muscleGroup} · {item.exercise.equipment}
              </Text>
              {item.bestLoad !== null ? (
                <View style={styles.bestRow}>
                  <Figure
                    value={String(item.bestLoad).replace('.', ',')}
                    unit={item.bestLoadUnit ?? 'kg'}
                    size={22}
                  />
                  <Text style={styles.cardMeta}>Última sessão: {item.lastSessionDate ?? '—'}</Text>
                </View>
              ) : (
                <Text style={styles.cardMeta}>Ainda sem sessões concluídas registradas</Text>
              )}
              <AppButton
                label="Ver análise"
                accessibilityLabel={`Ver análise de ${item.exercise.name}`}
                variant="secondary"
                compact
                onPress={() => onOpenExercise(item.exercise.id)}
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
    cardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: spacing.sm,
    },
    bestRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    cardTitle: {
      flex: 1,
      color: colors.textPrimary,
      fontFamily: fonts.display,
      fontSize: 22,
      lineHeight: 26,
      textTransform: 'uppercase',
    },
    countBadge: {
      backgroundColor: colors.accentSoft,
      color: colors.primary,
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radii.full,
      fontSize: typography.captionSize - 1,
      fontWeight: '700',
      overflow: 'hidden',
    },
    cardMeta: {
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
