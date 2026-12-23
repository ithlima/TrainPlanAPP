import { useCallback, useEffect, useState, useMemo } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppServices } from '@/bootstrap';
import { AppButton, AppCard, AppInput, EmptyState, ScreenHeader } from '@/components';
import {
  formatCivilDatePtBr,
  formatLoadValue,
  isAppError,
  moveItem,
  parseDecimalLoadInput,
  parsePositiveIntegerRepsInput,
} from '@/domain';
import type { Exercise, SessionExecutionView, SessionSetComparisonView } from '@/domain';
import { ExercisePickerModal } from '@/features/exercises/ExercisePickerModal';
import type { SessionCheckInOutcome } from '@/services';
import { fonts, radii, readableContentStyle, spacing, typography, useThemeColors } from '@/theme';
import type { ColorPalette } from '@/theme';

interface SetInputDraft {
  readonly loadText: string;
  readonly repsText: string;
}

function buildSetDraftFromEntity(setView: SessionSetComparisonView): SetInputDraft {
  const { set } = setView;
  const loadVal = set.executedLoad ?? set.plannedLoad;
  const repsVal = set.executedReps ?? set.plannedReps;
  return {
    loadText: loadVal !== null ? String(loadVal).replace('.', ',') : '',
    repsText: repsVal !== null ? String(repsVal) : '',
  };
}

function buildDraftMap(view: SessionExecutionView): Record<string, SetInputDraft> {
  const map: Record<string, SetInputDraft> = {};
  for (const exerciseView of view.exercises) {
    for (const setView of exerciseView.sets) {
      map[setView.set.id] = buildSetDraftFromEntity(setView);
    }
  }
  return map;
}

function mergeDraftMap(
  view: SessionExecutionView,
  existingDrafts: Record<string, SetInputDraft>,
  forceReplaceSetIds?: readonly string[],
): Record<string, SetInputDraft> {
  const forceSet = forceReplaceSetIds ? new Set(forceReplaceSetIds) : null;
  const next: Record<string, SetInputDraft> = {};
  for (const exerciseView of view.exercises) {
    for (const setView of exerciseView.sets) {
      const id = setView.set.id;
      const existing = existingDrafts[id];
      if (existing && !forceSet?.has(id)) {
        next[id] = existing;
      } else {
        next[id] = buildSetDraftFromEntity(setView);
      }
    }
  }
  return next;
}

export interface ActiveSessionScreenProps {
  readonly sessionId: string;
  readonly onCompleted: (outcome: SessionCheckInOutcome) => void;
  readonly onInterrupted?: () => void;
  readonly onBack?: () => void;
}

export function ActiveSessionScreen({
  sessionId,
  onCompleted,
  onInterrupted,
  onBack,
}: ActiveSessionScreenProps) {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { workoutSessionService } = useAppServices();

  const [view, setView] = useState<SessionExecutionView | null>(null);
  const [titleText, setTitleText] = useState('');
  const [setDrafts, setSetDrafts] = useState<Record<string, SetInputDraft>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [showPendingChoices, setShowPendingChoices] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackInfo, setFeedbackInfo] = useState<string | null>(null);

  const applyView = useCallback(
    (
      loaded: SessionExecutionView | null,
      options?: {
        readonly preserveDrafts?: boolean;
        readonly forceReplaceSetIds?: readonly string[];
      },
    ) => {
      setView(loaded);
      if (!loaded) {
        return;
      }
      if (options?.preserveDrafts) {
        setSetDrafts((current) => mergeDraftMap(loaded, current, options.forceReplaceSetIds));
      } else {
        setTitleText(loaded.session.workoutTitleSnapshot);
        setSetDrafts(buildDraftMap(loaded));
      }
    },
    [],
  );

  const refreshView = useCallback(
    async (options?: {
      readonly preserveDrafts?: boolean;
      readonly forceReplaceSetIds?: readonly string[];
    }) => {
      const loaded = await workoutSessionService.getSessionView(sessionId);
      applyView(loaded, {
        preserveDrafts: options?.preserveDrafts ?? true,
        forceReplaceSetIds: options?.forceReplaceSetIds,
      });
    },
    [workoutSessionService, sessionId, applyView],
  );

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

  const parseSetDraft = (setView: SessionSetComparisonView) => {
    const draft = setDrafts[setView.set.id] ?? { loadText: '', repsText: '' };
    const loadResult = parseDecimalLoadInput(draft.loadText);
    if (!loadResult.ok) {
      return { ok: false as const, message: loadResult.error.userMessage };
    }
    const repsResult = parsePositiveIntegerRepsInput(draft.repsText);
    if (!repsResult.ok) {
      return { ok: false as const, message: repsResult.error.userMessage };
    }
    return { ok: true as const, load: loadResult.value, reps: repsResult.value };
  };

  const handleAutoSaveSet = useCallback(
    async (setView: SessionSetComparisonView) => {
      const draft = setDrafts[setView.set.id];
      if (!draft) {
        return;
      }
      const loadResult = parseDecimalLoadInput(draft.loadText);
      const repsResult = parsePositiveIntegerRepsInput(draft.repsText);
      if (!loadResult.ok || !repsResult.ok) {
        return;
      }
      if (
        setView.set.executedLoad === loadResult.value &&
        setView.set.executedReps === repsResult.value
      ) {
        return;
      }
      try {
        await workoutSessionService.saveSetExecution(setView.set.id, {
          executedLoad: loadResult.value,
          executedReps: repsResult.value,
        });
      } catch {
        // Falha silenciosa no auto-save de campo; o rascunho permanece preservado em memória.
      }
    },
    [setDrafts, workoutSessionService],
  );

  const handleToggleSetCompleted = async (setView: SessionSetComparisonView) => {
    setFeedbackError(null);
    setFeedbackInfo(null);
    const isCurrentlyCompleted = setView.set.completionStatus === 'COMPLETED';
    const parsed = parseSetDraft(setView);

    if (!isCurrentlyCompleted && !parsed.ok) {
      setFeedbackError(parsed.message);
      return;
    }

    setBusy(true);
    try {
      await workoutSessionService.saveSetExecution(setView.set.id, {
        executedLoad: parsed.ok ? parsed.load : setView.set.executedLoad,
        executedReps: parsed.ok ? parsed.reps : setView.set.executedReps,
        completionStatus: isCurrentlyCompleted ? 'PENDING' : 'COMPLETED',
      });
      await refreshView({ preserveDrafts: true, forceReplaceSetIds: [setView.set.id] });
    } catch (error) {
      setFeedbackError(
        isAppError(error) ? error.userMessage : 'Não foi possível atualizar a série.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleAddSet = async (sessionExerciseId: string, loadUnit: 'kg' | 'lb') => {
    setBusy(true);
    setFeedbackError(null);
    try {
      await workoutSessionService.addExtraSet(sessionExerciseId, loadUnit);
      await refreshView({ preserveDrafts: true });
    } catch (error) {
      setFeedbackError(
        isAppError(error) ? error.userMessage : 'Não foi possível adicionar a série.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveSet = async (sessionSetId: string) => {
    setBusy(true);
    setFeedbackError(null);
    try {
      await workoutSessionService.removeSet(sessionSetId);
      await refreshView({ preserveDrafts: true });
    } catch (error) {
      setFeedbackError(isAppError(error) ? error.userMessage : 'Não foi possível remover a série.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveExercise = async (sessionExerciseId: string) => {
    setBusy(true);
    setFeedbackError(null);
    try {
      await workoutSessionService.removeExerciseFromSession(sessionExerciseId);
      await refreshView({ preserveDrafts: true });
    } catch (error) {
      setFeedbackError(
        isAppError(error) ? error.userMessage : 'Não foi possível remover o exercício.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProgress = async () => {
    if (!view) {
      return;
    }
    setBusy(true);
    setFeedbackError(null);
    setFeedbackInfo(null);
    try {
      if (titleText.trim().length > 0 && titleText.trim() !== view.session.workoutTitleSnapshot) {
        await workoutSessionService.updateSessionHeader(sessionId, {
          workoutTitleSnapshot: titleText.trim(),
        });
      }
      for (const exerciseView of view.exercises) {
        for (const setView of exerciseView.sets) {
          const parsed = parseSetDraft(setView);
          if (parsed.ok) {
            await workoutSessionService.saveSetExecution(setView.set.id, {
              executedLoad: parsed.load,
              executedReps: parsed.reps,
            });
          }
        }
      }
      await refreshView({ preserveDrafts: false });
      setFeedbackInfo('Progresso salvo localmente.');
    } catch (error) {
      setFeedbackError(
        isAppError(error) ? error.userMessage : 'Não foi possível salvar o progresso.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleAddExercise = async (exercise: Exercise) => {
    setPickerVisible(false);
    setBusy(true);
    setFeedbackError(null);
    try {
      await workoutSessionService.addExerciseToSession(sessionId, exercise.id);
      await refreshView();
    } catch (error) {
      setFeedbackError(
        isAppError(error) ? error.userMessage : 'Não foi possível adicionar o exercício.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleMoveExercise = async (fromIndex: number, toIndex: number) => {
    if (!view) {
      return;
    }
    const orderedIds = moveItem(
      view.exercises.map((item) => item.exercise.id),
      fromIndex,
      toIndex,
    );
    setBusy(true);
    try {
      await workoutSessionService.reorderSessionExercises(sessionId, orderedIds);
      await refreshView();
    } finally {
      setBusy(false);
    }
  };

  const handleCheckIn = async (pendingStrategy?: 'MARK_ALL_COMPLETED' | 'SKIP_PENDING') => {
    if (!view) {
      return;
    }
    setBusy(true);
    setFeedbackError(null);
    setFeedbackInfo(null);
    try {
      // Salva edições preenchidas antes do Check-in para garantir persistência dos valores reais.
      if (titleText.trim().length > 0 && titleText.trim() !== view.session.workoutTitleSnapshot) {
        await workoutSessionService.updateSessionHeader(sessionId, {
          workoutTitleSnapshot: titleText.trim(),
        });
      }
      for (const exerciseView of view.exercises) {
        for (const setView of exerciseView.sets) {
          const parsed = parseSetDraft(setView);
          if (parsed.ok) {
            await workoutSessionService.saveSetExecution(setView.set.id, {
              executedLoad: parsed.load,
              executedReps: parsed.reps,
            });
          }
        }
      }

      const outcome = await workoutSessionService.completeCheckIn(sessionId, { pendingStrategy });
      setShowPendingChoices(false);
      onCompleted(outcome);
    } catch (error) {
      if (isAppError(error) && error.code === 'ERR-DOM-005') {
        setShowPendingChoices(true);
      } else {
        setFeedbackError(
          isAppError(error) ? error.userMessage : 'Não foi possível concluir o treino.',
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleInterrupt = async () => {
    setBusy(true);
    setFeedbackError(null);
    try {
      await workoutSessionService.interruptSession(sessionId);
      setFeedbackInfo('Treino interrompido. Referências anteriores preservadas.');
      onInterrupted?.();
    } catch (error) {
      setFeedbackError(
        isAppError(error) ? error.userMessage : 'Não foi possível interromper o treino.',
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
          <ScreenHeader title="Sessão de treino" onBack={onBack} />
          <EmptyState
            title="Sessão não encontrada"
            description="Verifique o histórico de treinos para continuar."
          />
        </View>
      </SafeAreaView>
    );
  }

  const progressRatio =
    view.totalSetsCount > 0 ? Math.min(1, view.completedSetsCount / view.totalSetsCount) : 0;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={[readableContentStyle, styles.content]}
          keyboardShouldPersistTaps="handled"
        >
          <ScreenHeader
            title="Execução do treino"
            subtitle={`Em andamento · ${formatCivilDatePtBr(view.session.sessionDate)} às ${view.session.localStartTime}`}
            onBack={onBack}
          />

          <Text style={styles.progressCounter}>
            {view.completedSetsCount}
            <Text style={styles.progressCounterMuted}>
              /{view.totalSetsCount} séries concluídas
            </Text>
          </Text>

          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel="Progresso geral da sessão"
            accessibilityValue={{ min: 0, max: view.totalSetsCount, now: view.completedSetsCount }}
            style={[styles.progressTrack, { backgroundColor: colors.surfaceElevated }]}
          >
            <View
              style={[
                styles.progressFill,
                {
                  width: `${Math.round(progressRatio * 100)}%`,
                  backgroundColor: colors.primary,
                },
              ]}
            />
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
            <AppInput
              label="Título do treino"
              value={titleText}
              onChangeText={setTitleText}
              maxLength={100}
            />
            <AppButton
              label="Salvar progresso"
              variant="secondary"
              compact
              disabled={busy}
              onPress={() => {
                void handleSaveProgress();
              }}
            />
          </AppCard>

          <AppButton
            label="+ Adicionar exercício"
            variant="secondary"
            disabled={busy}
            onPress={() => setPickerVisible(true)}
            fullWidth
          />

          {view.exercises.length === 0 ? (
            <EmptyState
              title="Nenhum exercício na sessão"
              description="Adicione exercícios para configurar séries e registrar suas cargas e repetições."
            />
          ) : (
            view.exercises.map((exerciseView, exIndex) => (
              <AppCard key={exerciseView.exercise.id}>
                <View style={styles.exerciseHeader}>
                  <Text style={styles.exerciseTitle}>
                    {`Exercício ${exIndex + 1} — ${exerciseView.exercise.exerciseNameSnapshot}`}
                  </Text>
                  <View style={styles.exerciseControls}>
                    <AppButton
                      label="↑"
                      accessibilityLabel={`Subir Exercício ${exIndex + 1}`}
                      variant="secondary"
                      compact
                      disabled={busy || exIndex === 0}
                      onPress={() => {
                        void handleMoveExercise(exIndex, exIndex - 1);
                      }}
                    />
                    <AppButton
                      label="↓"
                      accessibilityLabel={`Descer Exercício ${exIndex + 1}`}
                      variant="secondary"
                      compact
                      disabled={busy || exIndex === view.exercises.length - 1}
                      onPress={() => {
                        void handleMoveExercise(exIndex, exIndex + 1);
                      }}
                    />
                    <AppButton
                      label="Remover"
                      accessibilityLabel={`Remover Exercício ${exIndex + 1}`}
                      variant="danger"
                      compact
                      disabled={busy}
                      onPress={() => {
                        void handleRemoveExercise(exerciseView.exercise.id);
                      }}
                    />
                  </View>
                </View>

                {exerciseView.sets.map((setView, setIndex) => {
                  const draft = setDrafts[setView.set.id] ?? { loadText: '', repsText: '' };
                  const isDone = setView.set.completionStatus === 'COMPLETED';
                  return (
                    <View
                      key={setView.set.id}
                      style={[styles.setBox, isDone ? styles.setBoxDone : null]}
                    >
                      <View style={styles.setHeader}>
                        <Text style={styles.setTitle}>{`Série ${setIndex + 1}`}</Text>
                        {setView.isExtraSet ? (
                          <Text style={styles.extraBadge}>Série extra</Text>
                        ) : null}
                      </View>

                      {view.session.creationType === 'TEMPLATE_BASED' ? (
                        <View style={styles.originLines}>
                          <Text style={styles.initialText}>
                            {setView.initialPrescription
                              ? `Inicial: ${formatLoadValue(setView.initialPrescription.load, setView.initialPrescription.loadUnit)} / ${setView.initialPrescription.reps} reps`
                              : 'Inicial: série adicionada na sessão'}
                          </Text>
                          <Text style={styles.lastRefText}>
                            {setView.previousReference
                              ? `Último: ${formatLoadValue(setView.previousReference.load, setView.previousReference.loadUnit)} / ${setView.previousReference.reps} reps`
                              : 'Último: sem execução anterior'}
                          </Text>
                        </View>
                      ) : null}

                      <View style={styles.inputsRow}>
                        <View style={styles.inputCol}>
                          <AppInput
                            label={`Carga (${setView.set.loadUnit})`}
                            accessibilityLabel={`Carga Série ${setIndex + 1} de ${exerciseView.exercise.exerciseNameSnapshot}`}
                            value={draft.loadText}
                            onChangeText={(text) =>
                              setSetDrafts((current) => {
                                const prev = current[setView.set.id] ?? {
                                  loadText: '',
                                  repsText: '',
                                };
                                return {
                                  ...current,
                                  [setView.set.id]: { ...prev, loadText: text },
                                };
                              })
                            }
                            onBlur={() => {
                              void handleAutoSaveSet(setView);
                            }}
                            keyboardType="decimal-pad"
                            placeholder="0"
                          />
                        </View>
                        <View style={styles.inputCol}>
                          <AppInput
                            label="Repetições"
                            accessibilityLabel={`Repetições Série ${setIndex + 1} de ${exerciseView.exercise.exerciseNameSnapshot}`}
                            value={draft.repsText}
                            onChangeText={(text) =>
                              setSetDrafts((current) => {
                                const prev = current[setView.set.id] ?? {
                                  loadText: '',
                                  repsText: '',
                                };
                                return {
                                  ...current,
                                  [setView.set.id]: { ...prev, repsText: text },
                                };
                              })
                            }
                            onBlur={() => {
                              void handleAutoSaveSet(setView);
                            }}
                            keyboardType="number-pad"
                            placeholder="12"
                          />
                        </View>
                      </View>

                      <View style={styles.setActions}>
                        <AppButton
                          label={isDone ? 'Concluída ✓' : 'Concluir série'}
                          accessibilityLabel={`${isDone ? 'Desmarcar' : 'Concluir'} Série ${setIndex + 1} de ${exerciseView.exercise.exerciseNameSnapshot}`}
                          variant={isDone ? 'primary' : 'secondary'}
                          compact
                          disabled={busy}
                          onPress={() => {
                            void handleToggleSetCompleted(setView);
                          }}
                        />
                        <AppButton
                          label="Remover série"
                          accessibilityLabel={`Remover Série ${setIndex + 1} de ${exerciseView.exercise.exerciseNameSnapshot}`}
                          variant="danger"
                          compact
                          disabled={busy}
                          onPress={() => {
                            void handleRemoveSet(setView.set.id);
                          }}
                        />
                      </View>
                    </View>
                  );
                })}

                <AppButton
                  label="+ Adicionar série"
                  accessibilityLabel={`Adicionar série em ${exerciseView.exercise.exerciseNameSnapshot}`}
                  variant="secondary"
                  compact
                  disabled={busy}
                  onPress={() => {
                    const lastUnit =
                      exerciseView.sets[exerciseView.sets.length - 1]?.set.loadUnit ?? 'kg';
                    void handleAddSet(exerciseView.exercise.id, lastUnit);
                  }}
                />
              </AppCard>
            ))
          )}

          {showPendingChoices ? (
            <AppCard highlighted>
              <Text style={styles.pendingTitle}>Existem séries ainda não marcadas</Text>
              <Text style={styles.pendingText}>Escolha como deseja concluir este treino:</Text>
              <View style={styles.pendingActions}>
                <AppButton
                  label="Marcar pendentes como concluídas"
                  disabled={busy}
                  onPress={() => {
                    void handleCheckIn('MARK_ALL_COMPLETED');
                  }}
                  fullWidth
                />
                <AppButton
                  label="Concluir apenas marcadas"
                  variant="secondary"
                  disabled={busy}
                  onPress={() => {
                    void handleCheckIn('SKIP_PENDING');
                  }}
                  fullWidth
                />
                <AppButton
                  label="Voltar e revisar"
                  variant="ghost"
                  disabled={busy}
                  onPress={() => setShowPendingChoices(false)}
                  fullWidth
                />
              </View>
            </AppCard>
          ) : null}

          <View style={styles.footerActions}>
            <AppButton
              label="Concluir treino / Check-in"
              disabled={busy}
              onPress={() => {
                void handleCheckIn();
              }}
              fullWidth
            />
            <AppButton
              label="Interromper treino"
              variant="danger"
              disabled={busy}
              onPress={() => {
                void handleInterrupt();
              }}
              fullWidth
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <ExercisePickerModal
        visible={pickerVisible}
        onSelectExercise={(exercise) => {
          void handleAddExercise(exercise);
        }}
        onClose={() => setPickerVisible(false)}
      />
    </SafeAreaView>
  );
}

function createStyles(colors: ColorPalette) {
  return StyleSheet.create({
    progressCounter: {
      color: colors.textPrimary,
      fontFamily: fonts.display,
      fontSize: 32,
      lineHeight: 36,
      fontVariant: ['tabular-nums'],
    },
    progressCounterMuted: {
      color: colors.textSecondary,
      fontFamily: fonts.display,
      fontSize: 22,
    },
    progressTrack: {
      height: 8,
      borderRadius: radii.full,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      borderRadius: radii.full,
    },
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
    exerciseHeader: {
      gap: spacing.xs,
    },
    exerciseTitle: {
      color: colors.textPrimary,
      fontFamily: fonts.display,
      fontSize: 22,
      lineHeight: 26,
      textTransform: 'uppercase',
    },
    exerciseControls: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    setBox: {
      backgroundColor: colors.inputBackground,
      borderColor: colors.surfaceBorder,
      borderWidth: 1,
      borderRadius: radii.md,
      padding: spacing.sm + 2,
      gap: spacing.xs + 2,
    },
    setBoxDone: {
      borderColor: colors.success,
    },
    setHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    setTitle: {
      color: colors.textPrimary,
      fontSize: typography.bodySize,
      fontWeight: '700',
    },
    extraBadge: {
      backgroundColor: colors.warningSurface,
      color: colors.warning,
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radii.full,
      fontSize: typography.captionSize - 2,
      fontWeight: '700',
      overflow: 'hidden',
    },
    originLines: {
      gap: 2,
    },
    initialText: {
      color: colors.textSecondary,
      fontSize: typography.captionSize - 1,
    },
    lastRefText: {
      color: colors.primary,
      fontSize: typography.captionSize - 1,
      fontWeight: '600',
    },
    inputsRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    inputCol: {
      flex: 1,
    },
    setActions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs + 2,
    },
    pendingTitle: {
      color: colors.warning,
      fontSize: typography.bodySize,
      fontWeight: '700',
    },
    pendingText: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
    },
    pendingActions: {
      gap: spacing.sm,
    },
    footerActions: {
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
