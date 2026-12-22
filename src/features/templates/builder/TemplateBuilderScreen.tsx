import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppServices } from '@/bootstrap';
import { AppButton, AppCard, AppInput, EmptyState, ScreenHeader, SetTokens } from '@/components';
import {
  analyzeTemplateDiff,
  formatLoadValue,
  isAppError,
  moveItem,
  renumberExercises,
  validateTemplateDraftForActivation,
} from '@/domain';
import type {
  Exercise,
  TemplateBuilderDraft,
  TemplateExerciseDraft,
  WorkoutTemplateWithStructure,
} from '@/domain';
import { ExercisePickerModal } from '@/features/exercises/ExercisePickerModal';
import { templateStructureToDraft } from '@/services';
import { fonts, radii, readableContentStyle, spacing, typography, useThemeColors } from '@/theme';
import type { ColorPalette } from '@/theme';

import { TemplateExerciseSetsEditor } from './TemplateExerciseSetsEditor';
import { TemplateSummaryStep } from './TemplateSummaryStep';

type BuilderStep = 'TITLE' | 'EXERCISES' | 'EXERCISE_DETAIL' | 'SUMMARY';

export interface TemplateBuilderScreenProps {
  readonly templateId?: string;
  readonly onSaved?: (saved: WorkoutTemplateWithStructure) => void;
  readonly onCancel?: () => void;
}

export function TemplateBuilderScreen({
  templateId,
  onSaved,
  onCancel,
}: TemplateBuilderScreenProps) {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { unitOfWork, templateBuilderService } = useAppServices();

  const [step, setStep] = useState<BuilderStep>('TITLE');
  const [loading, setLoading] = useState(Boolean(templateId));
  const [saving, setSaving] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [editingExerciseIndex, setEditingExerciseIndex] = useState<number | null>(null);
  const [confirmStructural, setConfirmStructural] = useState(false);

  const [loadedStructure, setLoadedStructure] = useState<WorkoutTemplateWithStructure | null>(null);
  const [draft, setDraft] = useState<TemplateBuilderDraft>({
    title: '',
    notes: null,
    exercises: [],
  });

  useEffect(() => {
    if (!templateId) {
      return;
    }
    let active = true;
    unitOfWork.repositories.workoutTemplates
      .findWithStructureById(templateId)
      .then((found) => {
        if (!active) {
          return;
        }
        if (!found) {
          setFeedbackError('Modelo de treino não encontrado.');
          return;
        }
        setLoadedStructure(found);
        setDraft(templateStructureToDraft(found));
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
  }, [templateId, unitOfWork]);

  const isEditingPublished =
    loadedStructure !== null && loadedStructure.template.status !== 'DRAFT';
  const canSaveDraft = !isEditingPublished;
  const currentVersion = loadedStructure?.template.structuralVersion ?? 1;

  const diff = useMemo(() => {
    if (!loadedStructure || !isEditingPublished) {
      return null;
    }
    return analyzeTemplateDiff(loadedStructure, draft);
  }, [loadedStructure, isEditingPublished, draft]);

  const validation = useMemo(() => validateTemplateDraftForActivation(draft), [draft]);

  const handleAddExercise = (exercise: Exercise) => {
    setPickerVisible(false);
    setDraft((current) => ({
      ...current,
      exercises: renumberExercises([
        ...current.exercises,
        {
          exerciseId: exercise.id,
          exerciseNameSnapshot: exercise.name,
          muscleGroupSnapshot: exercise.muscleGroup,
          equipmentSnapshot: exercise.equipment,
          loadModalitySnapshot: exercise.loadModality,
          defaultUnitSnapshot: exercise.defaultLoadUnit,
          displayOrder: current.exercises.length + 1,
          notes: null,
          sets: [],
        },
      ]),
    }));
    setFeedbackError(null);
    setFeedbackSuccess(null);
  };

  const handleRemoveExercise = (index: number) => {
    setDraft((current) => ({
      ...current,
      exercises: renumberExercises(current.exercises.filter((_, itemIndex) => itemIndex !== index)),
    }));
  };

  const handleMoveExercise = (fromIndex: number, toIndex: number) => {
    setDraft((current) => ({
      ...current,
      exercises: renumberExercises(moveItem(current.exercises, fromIndex, toIndex)),
    }));
  };

  const handleSaveExerciseDetail = (updated: TemplateExerciseDraft) => {
    if (editingExerciseIndex === null) {
      return;
    }
    setDraft((current) => ({
      ...current,
      exercises: renumberExercises(
        current.exercises.map((item, index) => (index === editingExerciseIndex ? updated : item)),
      ),
    }));
    setEditingExerciseIndex(null);
    setStep('EXERCISES');
  };

  const handleSaveDraft = async () => {
    setSaving(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    try {
      const result = await templateBuilderService.saveDraft(draft);
      setLoadedStructure(result.template);
      setDraft(templateStructureToDraft(result.template));
      setFeedbackSuccess('Rascunho salvo localmente.');
    } catch (error) {
      setFeedbackError(
        isAppError(error) ? error.userMessage : 'Não foi possível salvar o rascunho.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTemplate = async () => {
    setSaving(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    try {
      const result = await templateBuilderService.saveTemplate(draft, {
        confirmStructuralChange: confirmStructural,
      });
      setLoadedStructure(result.template);
      setDraft(templateStructureToDraft(result.template));
      setConfirmStructural(false);
      setFeedbackSuccess('Modelo salvo com sucesso.');
      onSaved?.(result.template);
    } catch (error) {
      setFeedbackError(isAppError(error) ? error.userMessage : 'Não foi possível salvar o treino.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Carregando modelo...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (step === 'EXERCISE_DETAIL' && editingExerciseIndex !== null) {
    const selectedExercise = draft.exercises[editingExerciseIndex];
    if (selectedExercise) {
      return (
        <TemplateExerciseSetsEditor
          exercise={selectedExercise}
          exerciseNumber={editingExerciseIndex + 1}
          onSave={handleSaveExerciseDetail}
          onBack={() => {
            setEditingExerciseIndex(null);
            setStep('EXERCISES');
          }}
        />
      );
    }
  }

  if (step === 'SUMMARY') {
    return (
      <TemplateSummaryStep
        draft={draft}
        isEditingPublished={isEditingPublished}
        currentVersion={currentVersion}
        diff={diff}
        confirmStructuralChange={confirmStructural}
        onToggleConfirmStructural={() => setConfirmStructural((prev) => !prev)}
        validationMessages={validation.issues.map((issue) => issue.message)}
        saving={saving}
        canSaveDraft={canSaveDraft}
        onSaveTemplate={() => {
          void handleSaveTemplate();
        }}
        onSaveDraft={() => {
          void handleSaveDraft();
        }}
        onBack={() => setStep('EXERCISES')}
      />
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={[readableContentStyle, styles.content]}
        keyboardShouldPersistTaps="handled"
      >
        <ScreenHeader
          title={
            step === 'TITLE'
              ? isEditingPublished
                ? 'Editar treino'
                : 'Criar treino'
              : 'Exercícios do treino'
          }
          subtitle={
            step === 'TITLE'
              ? 'Etapa 1 de 4 — Informe o título do treino reutilizável.'
              : 'Etapa 2 de 4 — Adicione, reordene e toque em cada exercício para configurar suas séries.'
          }
          onBack={step === 'EXERCISES' ? () => setStep('TITLE') : onCancel}
          backLabel={step === 'EXERCISES' ? 'Voltar ao título' : 'Cancelar'}
        />

        {feedbackError ? (
          <View style={styles.errorBanner}>
            <Text accessibilityRole="alert" style={styles.errorText}>
              {feedbackError}
            </Text>
          </View>
        ) : null}

        {feedbackSuccess ? (
          <View style={styles.successBanner}>
            <Text style={styles.successText}>{feedbackSuccess}</Text>
          </View>
        ) : null}

        {step === 'TITLE' ? (
          <View style={styles.stepSection}>
            <AppInput
              label="Título do treino"
              value={draft.title}
              onChangeText={(text) => {
                setDraft((current) => ({ ...current, title: text }));
                setFeedbackError(null);
              }}
              placeholder="Ex.: Treino 1 — Quadríceps"
              maxLength={100}
            />

            <AppInput
              label="Observações do treino (opcional)"
              value={draft.notes ?? ''}
              onChangeText={(text) =>
                setDraft((current) => ({
                  ...current,
                  notes: text.length > 0 ? text : null,
                }))
              }
              placeholder="Ex.: Aquecimento livre antes da 1ª série"
              multiline
              maxLength={500}
            />

            <AppButton
              label="Adicionar exercícios"
              onPress={() => {
                if (draft.title.trim().length < 2) {
                  setFeedbackError('Informe um título para o treino (mín. 2 caracteres).');
                  return;
                }
                setFeedbackError(null);
                setStep('EXERCISES');
              }}
              fullWidth
            />

            {canSaveDraft ? (
              <AppButton
                label="Salvar rascunho"
                variant="secondary"
                onPress={() => {
                  void handleSaveDraft();
                }}
                disabled={saving}
                fullWidth
              />
            ) : null}
          </View>
        ) : (
          <View style={styles.stepSection}>
            <AppCard>
              <Text style={styles.draftTitleLabel}>Título do treino</Text>
              <Text style={styles.draftTitleValue}>{draft.title}</Text>
            </AppCard>

            <AppButton
              label="Adicionar exercícios"
              onPress={() => setPickerVisible(true)}
              fullWidth
            />

            {draft.exercises.length === 0 ? (
              <EmptyState
                title="Nenhum exercício adicionado"
                description="Adicione exercícios cadastrados ou crie novos inline para configurar as séries."
              />
            ) : (
              draft.exercises.map((exercise, index) => (
                <AppCard
                  key={exercise.id ?? `${exercise.exerciseId}-${index}`}
                  highlighted={exercise.sets.length === 0}
                >
                  <View style={styles.exerciseTitleRow}>
                    <View
                      style={[styles.exerciseNumBadge, { backgroundColor: colors.surfaceElevated }]}
                    >
                      <Text style={styles.exerciseNumText}>{index + 1}</Text>
                    </View>
                    <Text style={styles.exerciseCardTitle}>
                      {`Exercício ${index + 1} — ${exercise.exerciseNameSnapshot ?? `Exercício ${index + 1}`}`}
                    </Text>
                  </View>
                  {exercise.sets.length === 0 ? (
                    <Text style={styles.pendingText}>Pendente: configure ao menos 1 série.</Text>
                  ) : (
                    <View style={styles.setsPreview}>
                      <SetTokens
                        sets={exercise.sets.map((set) => ({
                          reps: set.initialReps,
                          load: set.initialLoad,
                          unit: set.loadUnit,
                        }))}
                        max={4}
                      />
                      {exercise.sets.map((set, setIndex) => (
                        <Text key={set.id ?? `prev-${index}-${setIndex}`} style={styles.setPreview}>
                          {`Série ${setIndex + 1}: ${set.initialReps} reps / ${formatLoadValue(set.initialLoad, set.loadUnit)}`}
                        </Text>
                      ))}
                    </View>
                  )}

                  <View style={styles.exerciseActions}>
                    <AppButton
                      label="Configurar séries"
                      accessibilityLabel={`Configurar séries de ${exercise.exerciseNameSnapshot ?? `Exercício ${index + 1}`}`}
                      variant="primary"
                      compact
                      onPress={() => {
                        setEditingExerciseIndex(index);
                        setStep('EXERCISE_DETAIL');
                      }}
                    />
                    <AppButton
                      label="↑"
                      accessibilityLabel={`Subir Exercício ${index + 1}`}
                      variant="secondary"
                      compact
                      disabled={index === 0}
                      onPress={() => handleMoveExercise(index, index - 1)}
                    />
                    <AppButton
                      label="↓"
                      accessibilityLabel={`Descer Exercício ${index + 1}`}
                      variant="secondary"
                      compact
                      disabled={index === draft.exercises.length - 1}
                      onPress={() => handleMoveExercise(index, index + 1)}
                    />
                    <AppButton
                      label="Remover"
                      accessibilityLabel={`Remover Exercício ${index + 1}`}
                      variant="danger"
                      compact
                      onPress={() => handleRemoveExercise(index)}
                    />
                  </View>
                </AppCard>
              ))
            )}

            <View style={styles.stepFooter}>
              <AppButton label="Revisar resumo" onPress={() => setStep('SUMMARY')} fullWidth />
              {canSaveDraft ? (
                <AppButton
                  label="Salvar rascunho"
                  variant="secondary"
                  onPress={() => {
                    void handleSaveDraft();
                  }}
                  disabled={saving}
                  fullWidth
                />
              ) : null}
            </View>
          </View>
        )}
      </ScrollView>

      <ExercisePickerModal
        visible={pickerVisible}
        onSelectExercise={handleAddExercise}
        onClose={() => setPickerVisible(false)}
      />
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
      gap: spacing.md,
    },
    loadingText: {
      color: colors.textSecondary,
      fontSize: typography.bodySize,
    },
    content: {
      padding: spacing.md,
      gap: spacing.md,
      paddingBottom: spacing.xl,
    },
    stepSection: {
      gap: spacing.md,
    },
    draftTitleLabel: {
      color: colors.textSecondary,
      fontSize: typography.captionSize - 1,
      fontWeight: '600',
    },
    draftTitleValue: {
      color: colors.textPrimary,
      fontSize: typography.bodySize + 1,
      fontWeight: '700',
    },
    exerciseTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.item,
    },
    exerciseNumBadge: {
      width: 40,
      height: 40,
      borderRadius: radii.control,
      alignItems: 'center',
      justifyContent: 'center',
    },
    exerciseNumText: {
      color: colors.textPrimary,
      fontFamily: fonts.display,
      fontSize: 22,
      lineHeight: 26,
    },
    exerciseCardTitle: {
      flex: 1,
      color: colors.textPrimary,
      fontFamily: fonts.display,
      fontSize: 21,
      lineHeight: 25,
      textTransform: 'uppercase',
    },
    pendingText: {
      color: colors.warning,
      fontSize: typography.captionSize,
      fontWeight: '600',
    },
    setsPreview: {
      gap: 2,
    },
    setPreview: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
    },
    exerciseActions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs + 2,
      marginTop: spacing.xs,
    },
    stepFooter: {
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
    successBanner: {
      backgroundColor: colors.successSurface,
      borderColor: colors.success,
      borderWidth: 1,
      borderRadius: radii.md,
      padding: spacing.sm + 4,
    },
    successText: {
      color: colors.success,
      fontSize: typography.captionSize,
      fontWeight: '600',
    },
  });
}
