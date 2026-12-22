import { useCallback, useEffect, useState, useMemo } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppServices } from '@/bootstrap';
import { AppButton, AppCard, EmptyState, Figure, ScreenHeader, SetTokens } from '@/components';
import { formatCivilDatePtBr, formatLoadValue, isAppError } from '@/domain';
import type { TemplateDetailView } from '@/domain';
import { fonts, radii, readableContentStyle, spacing, typography, useThemeColors } from '@/theme';
import type { ColorPalette } from '@/theme';

export interface TemplateDetailScreenProps {
  readonly templateId: string;
  readonly onEdit: (templateId: string) => void;
  readonly onStartSession?: (templateId: string) => void;
  readonly onDuplicated?: (newTemplateId: string) => void;
  readonly onBack?: () => void;
}

export function TemplateDetailScreen({
  templateId,
  onEdit,
  onStartSession,
  onDuplicated,
  onBack,
}: TemplateDetailScreenProps) {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { templateLibraryService } = useAppServices();
  const [detail, setDetail] = useState<TemplateDetailView | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackInfo, setFeedbackInfo] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const found = await templateLibraryService.getTemplateDetails(templateId);
      setDetail(found);
    } catch (error) {
      setFeedbackError(
        isAppError(error) ? error.userMessage : 'Não foi possível carregar o modelo.',
      );
    } finally {
      setLoading(false);
    }
  }, [templateLibraryService, templateId]);

  useEffect(() => {
    let active = true;
    templateLibraryService
      .getTemplateDetails(templateId)
      .then((found) => {
        if (active) {
          setDetail(found);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setFeedbackError(
            isAppError(error) ? error.userMessage : 'Não foi possível carregar o modelo.',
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
  }, [templateLibraryService, templateId]);

  const handleDuplicate = async () => {
    setFeedbackError(null);
    try {
      const copy = await templateLibraryService.duplicateTemplate(templateId);
      setFeedbackInfo(`Cópia criada: "${copy.template.title}".`);
      onDuplicated?.(copy.template.id);
    } catch (error) {
      setFeedbackError(
        isAppError(error) ? error.userMessage : 'Não foi possível duplicar o modelo.',
      );
    }
  };

  const handleArchiveToggle = async () => {
    if (!detail) {
      return;
    }
    setFeedbackError(null);
    try {
      if (detail.template.status === 'ARCHIVED') {
        await templateLibraryService.unarchiveTemplate(templateId);
        setFeedbackInfo('Modelo reativado.');
      } else {
        await templateLibraryService.archiveTemplate(templateId);
        setFeedbackInfo('Modelo arquivado.');
      }
      await loadDetail();
    } catch (error) {
      setFeedbackError(
        isAppError(error) ? error.userMessage : 'Não foi possível atualizar o modelo.',
      );
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!detail) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={[readableContentStyle, styles.content]}>
          <ScreenHeader title="Detalhes do modelo" onBack={onBack} />
          <EmptyState
            title="Modelo não encontrado"
            description="O modelo pode ter sido removido ou descartado."
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={[readableContentStyle, styles.content]}>
        <ScreenHeader
          title={detail.template.title}
          subtitle={`Versão v${detail.template.structuralVersion}`}
          onBack={onBack}
        />

        <View style={styles.metricsRow}>
          <View>
            <Text style={styles.exerciseMeta}>Exercícios</Text>
            <Figure value={String(detail.exercises.length)} size={28} />
          </View>
          <View>
            <Text style={styles.exerciseMeta}>Séries</Text>
            <Figure value={String(detail.totalPlannedSets)} size={28} />
          </View>
        </View>

        {feedbackError ? (
          <View style={styles.errorBanner}>
            <Text accessibilityRole="alert" style={styles.errorText}>
              {feedbackError}
            </Text>
          </View>
        ) : null}

        {feedbackInfo ? (
          <View style={styles.infoBanner}>
            <Text style={styles.infoText}>{feedbackInfo}</Text>
          </View>
        ) : null}

        <AppCard>
          <Text style={styles.referenceHeader}>Últimos resultados executados</Text>
          <Text style={styles.referenceStatus}>
            {detail.lastExecutionDate
              ? `Último check-in registrado em ${formatCivilDatePtBr(detail.lastExecutionDate)}`
              : 'Sem execuções registradas'}
          </Text>
          <Text style={styles.referenceNote}>
            A prescrição inicial é preservada separadamente da referência mais recente executada.
          </Text>
        </AppCard>

        {detail.exercises.map((entry, index) => (
          <AppCard key={entry.exercise.id}>
            <Text style={styles.exerciseTitle}>
              {`Exercício ${index + 1} — ${entry.exercise.exerciseNameSnapshot}`}
            </Text>
            <Text style={styles.exerciseMeta}>
              {`${entry.exercise.muscleGroupSnapshot} · ${entry.exercise.equipmentSnapshot}`}
            </Text>
            {entry.exercise.notes ? <Text style={styles.notes}>{entry.exercise.notes}</Text> : null}

            <SetTokens
              sets={entry.sets.map((setEntry) => ({
                reps: setEntry.latestReference?.latestReps ?? setEntry.set.initialReps,
                load: setEntry.latestReference?.latestLoad ?? setEntry.set.initialLoad,
                unit: setEntry.latestReference?.loadUnit ?? setEntry.set.loadUnit,
              }))}
            />

            <View style={styles.setsList}>
              {entry.sets.map((setEntry, setIndex) => (
                <View key={setEntry.set.id} style={styles.setRow}>
                  <Text style={styles.setNumber}>{`Série ${setIndex + 1}`}</Text>
                  <Text style={styles.plannedLine}>
                    {`Prescrição inicial: ${setEntry.set.initialReps} reps / ${formatLoadValue(setEntry.set.initialLoad, setEntry.set.loadUnit)}`}
                  </Text>
                  <Text
                    style={[
                      styles.executedLine,
                      setEntry.latestReference ? styles.executedActive : null,
                    ]}
                  >
                    {setEntry.latestReference
                      ? `Último executado: ${setEntry.latestReference.latestReps} reps / ${formatLoadValue(setEntry.latestReference.latestLoad, setEntry.latestReference.loadUnit)} (${formatCivilDatePtBr(setEntry.latestReference.executionDate)})`
                      : 'Último executado: Sem execuções registradas'}
                  </Text>
                </View>
              ))}
            </View>
          </AppCard>
        ))}

        <View style={styles.actions}>
          {detail.template.status === 'ACTIVE' && onStartSession ? (
            <AppButton
              label="Iniciar treino"
              onPress={() => onStartSession(templateId)}
              fullWidth
            />
          ) : null}
          <AppButton
            label="Editar modelo"
            variant={onStartSession ? 'secondary' : 'primary'}
            onPress={() => onEdit(templateId)}
            fullWidth
          />
          <AppButton
            label="Duplicar modelo"
            variant="secondary"
            onPress={() => {
              void handleDuplicate();
            }}
            fullWidth
          />
          <AppButton
            label={detail.template.status === 'ARCHIVED' ? 'Reativar modelo' : 'Arquivar modelo'}
            variant={detail.template.status === 'ARCHIVED' ? 'secondary' : 'danger'}
            onPress={() => {
              void handleArchiveToggle();
            }}
            fullWidth
          />
        </View>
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
    loadingContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    content: {
      padding: spacing.margin,
      gap: spacing.md,
      paddingBottom: spacing.xl,
    },
    metricsRow: {
      flexDirection: 'row',
      gap: spacing.group,
    },
    referenceHeader: {
      color: colors.textPrimary,
      fontFamily: fonts.display,
      fontSize: 18,
      textTransform: 'uppercase',
    },
    referenceStatus: {
      color: colors.primary,
      fontSize: typography.captionSize,
      fontWeight: '600',
    },
    referenceNote: {
      color: colors.textSecondary,
      fontSize: typography.captionSize - 1,
    },
    exerciseTitle: {
      color: colors.textPrimary,
      fontFamily: fonts.display,
      fontSize: 22,
      lineHeight: 26,
      textTransform: 'uppercase',
    },
    exerciseMeta: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
    },
    notes: {
      color: colors.textPrimary,
      fontSize: typography.captionSize,
      fontStyle: 'italic',
    },
    setsList: {
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    setRow: {
      backgroundColor: colors.inputBackground,
      borderColor: colors.surfaceBorder,
      borderWidth: 1,
      borderRadius: radii.md,
      padding: spacing.sm + 2,
      gap: 2,
    },
    setNumber: {
      color: colors.textPrimary,
      fontSize: typography.captionSize,
      fontWeight: '700',
    },
    plannedLine: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
    },
    executedLine: {
      color: colors.textSecondary,
      fontSize: typography.captionSize - 1,
    },
    executedActive: {
      color: colors.success,
      fontWeight: '600',
    },
    actions: {
      gap: spacing.sm,
      marginTop: spacing.xs,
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
    infoBanner: {
      backgroundColor: colors.successSurface,
      borderColor: colors.success,
      borderWidth: 1,
      borderRadius: radii.md,
      padding: spacing.sm + 4,
    },
    infoText: {
      color: colors.success,
      fontSize: typography.captionSize,
      fontWeight: '600',
    },
  });
}
