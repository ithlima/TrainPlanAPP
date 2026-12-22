import { useCallback, useEffect, useState, useMemo } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppServices } from '@/bootstrap';
import {
  AppButton,
  AppCard,
  AppInput,
  EmptyState,
  Figure,
  ScreenHeader,
  SetTokens,
} from '@/components';
import {
  formatCivilDatePtBr,
  formatLoadValue,
  isAppError,
  parseDecimalLoadInput,
  parsePositiveIntegerRepsInput,
} from '@/domain';
import type { SessionExecutionView } from '@/domain';
import { fonts, radii, readableContentStyle, spacing, typography, useThemeColors } from '@/theme';
import type { ColorPalette } from '@/theme';

export interface SessionDetailScreenProps {
  readonly sessionId: string;
  readonly onTemplateCreated?: (templateId: string) => void;
  readonly onBack?: () => void;
}

export function SessionDetailScreen({
  sessionId,
  onTemplateCreated,
  onBack,
}: SessionDetailScreenProps) {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { workoutSessionService } = useAppServices();

  const [view, setView] = useState<SessionExecutionView | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [templateTitle, setTemplateTitle] = useState('');
  const [editing, setEditing] = useState(false);
  const [editDate, setEditDate] = useState('');
  const [editSets, setEditSets] = useState<Record<string, { load: string; reps: string }>>({});
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackInfo, setFeedbackInfo] = useState<string | null>(null);

  const applyView = useCallback((loaded: SessionExecutionView | null) => {
    setView(loaded);
    if (loaded) {
      setTemplateTitle(loaded.session.workoutTitleSnapshot);
      setEditDate(loaded.session.sessionDate);
      const map: Record<string, { load: string; reps: string }> = {};
      for (const ex of loaded.exercises) {
        for (const s of ex.sets) {
          map[s.set.id] = {
            load: s.set.executedLoad !== null ? String(s.set.executedLoad).replace('.', ',') : '0',
            reps: s.set.executedReps !== null ? String(s.set.executedReps) : '1',
          };
        }
      }
      setEditSets(map);
    }
  }, []);

  useEffect(() => {
    let active = true;
    workoutSessionService
      .getSessionView(sessionId)
      .then((loaded) => {
        if (active) {
          applyView(loaded);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setFeedbackError(
            isAppError(error) ? error.userMessage : 'Não foi possível carregar a sessão.',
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
  }, [workoutSessionService, sessionId, applyView]);

  const handleSaveAsTemplate = async () => {
    setBusy(true);
    setFeedbackError(null);
    setFeedbackInfo(null);
    try {
      const created = await workoutSessionService.saveFreeSessionAsTemplate(
        sessionId,
        templateTitle,
      );
      setFeedbackInfo(`Modelo "${created.template.title}" criado com sucesso.`);
      onTemplateCreated?.(created.template.id);
    } catch (error) {
      setFeedbackError(
        isAppError(error) ? error.userMessage : 'Não foi possível salvar como modelo.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmRectification = async () => {
    if (!view) {
      return;
    }
    const setChanges: { setId: string; update: { executedLoad: number; executedReps: number } }[] =
      [];

    for (const ex of view.exercises) {
      for (const setView of ex.sets) {
        if (setView.set.completionStatus !== 'COMPLETED') {
          continue;
        }
        const draft = editSets[setView.set.id];
        if (!draft) {
          continue;
        }
        const loadParsed = parseDecimalLoadInput(draft.load);
        if (!loadParsed.ok) {
          setFeedbackError(loadParsed.error.userMessage);
          return;
        }
        const repsParsed = parsePositiveIntegerRepsInput(draft.reps);
        if (!repsParsed.ok) {
          setFeedbackError(repsParsed.error.userMessage);
          return;
        }
        setChanges.push({
          setId: setView.set.id,
          update: { executedLoad: loadParsed.value, executedReps: repsParsed.value },
        });
      }
    }

    setBusy(true);
    setFeedbackError(null);
    setFeedbackInfo(null);
    try {
      const outcome = await workoutSessionService.rectifyCompletedSession(
        sessionId,
        {
          session: { sessionDate: editDate.trim() },
          sets: setChanges,
        },
        { confirmHistoricalRectification: true },
      );
      applyView(outcome.view);
      setEditing(false);
      setFeedbackInfo('Sessão atualizada e referências recalculadas pela cronologia real.');
    } catch (error) {
      setFeedbackError(
        isAppError(error) ? error.userMessage : 'Não foi possível retificar a sessão.',
      );
    } finally {
      setBusy(false);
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

  if (!view) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.content}>
          <ScreenHeader title="Detalhes da sessão" onBack={onBack} />
          <EmptyState title="Sessão não encontrada" description="O registro não está disponível." />
        </View>
      </SafeAreaView>
    );
  }

  const statusLabel = view.session.status === 'COMPLETED' ? 'Concluído' : 'Interrompido';
  const originLabel =
    view.session.creationType === 'FREE'
      ? 'Treino livre'
      : `Baseado em modelo (v${view.session.sourceTemplateVersion ?? 1})`;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={[readableContentStyle, styles.content]}>
        <ScreenHeader
          title={view.session.workoutTitleSnapshot}
          subtitle={`${statusLabel} · ${formatCivilDatePtBr(view.session.sessionDate)} às ${view.session.localStartTime} · ${originLabel}`}
          onBack={onBack}
        />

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

        <View style={styles.figuresRow}>
          <View>
            <Text style={styles.summaryMeta}>Séries</Text>
            <Figure
              value={String(view.completedSetsCount)}
              unit={`de ${view.totalSetsCount}`}
              size={28}
            />
          </View>
          <View>
            <Text style={styles.summaryMeta}>Volume (kg)</Text>
            <Figure value={String(view.volumeByUnit.kg)} unit="kg" size={28} />
          </View>
          {view.volumeByUnit.lb > 0 ? (
            <View>
              <Text style={styles.summaryMeta}>Volume (lb)</Text>
              <Figure value={String(view.volumeByUnit.lb)} unit="lb" size={28} />
            </View>
          ) : null}
        </View>

        {editing ? (
          <AppCard highlighted>
            <Text style={styles.sectionTitle}>Editar sessão concluída</Text>
            <Text style={styles.hint}>
              As referências do modelo serão recalculadas pela data de execução real (não pela data
              de edição).
            </Text>
            <AppInput label="Data da execução" value={editDate} onChangeText={setEditDate} />
          </AppCard>
        ) : null}

        {view.exercises.map((entry, exIndex) => (
          <AppCard key={entry.exercise.id}>
            <Text style={styles.exerciseTitle}>
              {`Exercício ${exIndex + 1} — ${entry.exercise.exerciseNameSnapshot}`}
            </Text>
            <SetTokens
              sets={entry.sets
                .filter(
                  (sv) =>
                    sv.set.completionStatus === 'COMPLETED' &&
                    sv.set.executedLoad !== null &&
                    sv.set.executedReps !== null,
                )
                .map((sv) => ({
                  reps: sv.set.executedReps ?? 0,
                  load: sv.set.executedLoad ?? 0,
                  unit: sv.set.loadUnit,
                }))}
            />
            {entry.sets.map((setView, setIndex) => {
              const draft = editSets[setView.set.id] ?? { load: '0', reps: '1' };
              return (
                <View key={setView.set.id} style={styles.setRow}>
                  <Text style={styles.setTitle}>
                    {`Série ${setIndex + 1}${setView.isExtraSet ? ' (extra)' : ''}`}
                  </Text>
                  {setView.initialPrescription ? (
                    <Text style={styles.originLine}>
                      {`Inicial: ${formatLoadValue(setView.initialPrescription.load, setView.initialPrescription.loadUnit)} / ${setView.initialPrescription.reps} reps`}
                    </Text>
                  ) : null}
                  {setView.previousReference ? (
                    <Text style={styles.originLine}>
                      {`Último na época: ${formatLoadValue(setView.previousReference.load, setView.previousReference.loadUnit)} / ${setView.previousReference.reps} reps`}
                    </Text>
                  ) : null}
                  {editing && setView.set.completionStatus === 'COMPLETED' ? (
                    <View style={styles.inputsRow}>
                      <View style={styles.inputCol}>
                        <AppInput
                          label="Carga executada"
                          value={draft.load}
                          onChangeText={(text) =>
                            setEditSets((current) => ({
                              ...current,
                              [setView.set.id]: { ...draft, load: text },
                            }))
                          }
                          keyboardType="decimal-pad"
                        />
                      </View>
                      <View style={styles.inputCol}>
                        <AppInput
                          label="Reps executadas"
                          value={draft.reps}
                          onChangeText={(text) =>
                            setEditSets((current) => ({
                              ...current,
                              [setView.set.id]: { ...draft, reps: text },
                            }))
                          }
                          keyboardType="number-pad"
                        />
                      </View>
                    </View>
                  ) : (
                    <Text style={styles.executedLine}>
                      {setView.set.completionStatus === 'COMPLETED' &&
                      setView.set.executedLoad !== null &&
                      setView.set.executedReps !== null
                        ? `Executado: ${formatLoadValue(setView.set.executedLoad, setView.set.loadUnit)} / ${setView.set.executedReps} reps`
                        : `Status: ${setView.set.completionStatus}`}
                    </Text>
                  )}
                </View>
              );
            })}
          </AppCard>
        ))}

        {view.session.status === 'COMPLETED' && view.session.creationType === 'FREE' ? (
          <AppCard highlighted>
            <Text style={styles.sectionTitle}>Salvar como modelo</Text>
            <Text style={styles.hint}>
              Cria uma nova ficha reutilizável a partir desta sessão sem duplicar nem alterar o
              histórico original.
            </Text>
            <AppInput
              label="Nome do novo modelo"
              value={templateTitle}
              onChangeText={setTemplateTitle}
              maxLength={100}
            />
            <AppButton
              label="Salvar como modelo"
              disabled={busy}
              onPress={() => {
                void handleSaveAsTemplate();
              }}
              fullWidth
            />
          </AppCard>
        ) : null}

        {view.session.status === 'COMPLETED' ? (
          <View style={styles.actions}>
            {editing ? (
              <>
                <AppButton
                  label="Confirmar retificação"
                  disabled={busy}
                  onPress={() => {
                    void handleConfirmRectification();
                  }}
                  fullWidth
                />
                <AppButton
                  label="Cancelar edição"
                  variant="secondary"
                  disabled={busy}
                  onPress={() => setEditing(false)}
                  fullWidth
                />
              </>
            ) : (
              <AppButton
                label="Editar sessão concluída"
                variant="secondary"
                disabled={busy}
                onPress={() => setEditing(true)}
                fullWidth
              />
            )}
          </View>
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
    loadingContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    content: {
      padding: spacing.md,
      gap: spacing.md,
      paddingBottom: spacing.xl,
    },
    figuresRow: {
      flexDirection: 'row',
      gap: spacing.group,
    },
    summaryText: {
      color: colors.textPrimary,
      fontSize: typography.bodySize,
      fontWeight: '700',
    },
    summaryMeta: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
    },
    sectionTitle: {
      color: colors.textPrimary,
      fontSize: typography.bodySize,
      fontWeight: '700',
    },
    hint: {
      color: colors.textSecondary,
      fontSize: typography.captionSize - 1,
      lineHeight: 18,
    },
    exerciseTitle: {
      color: colors.textPrimary,
      fontFamily: fonts.display,
      fontSize: 22,
      lineHeight: 26,
      textTransform: 'uppercase',
    },
    setRow: {
      backgroundColor: colors.inputBackground,
      borderColor: colors.surfaceBorder,
      borderWidth: 1,
      borderRadius: radii.md,
      padding: spacing.sm + 2,
      gap: 2,
    },
    setTitle: {
      color: colors.textPrimary,
      fontSize: typography.captionSize,
      fontWeight: '700',
    },
    originLine: {
      color: colors.textSecondary,
      fontSize: typography.captionSize - 1,
    },
    executedLine: {
      color: colors.success,
      fontSize: typography.captionSize,
      fontWeight: '600',
    },
    inputsRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    inputCol: {
      flex: 1,
    },
    actions: {
      gap: spacing.sm,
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
