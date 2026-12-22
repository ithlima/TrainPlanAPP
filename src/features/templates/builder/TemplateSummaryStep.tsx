import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton, AppCard, Figure, ScreenHeader, SetTokens } from '@/components';
import { formatLoadValue } from '@/domain';
import type { TemplateBuilderDraft, TemplateVersionDiff } from '@/domain';
import { fonts, radii, readableContentStyle, spacing, typography, useThemeColors } from '@/theme';
import type { ColorPalette } from '@/theme';

export interface TemplateSummaryStepProps {
  readonly draft: TemplateBuilderDraft;
  readonly isEditingPublished: boolean;
  readonly currentVersion: number;
  readonly diff: TemplateVersionDiff | null;
  readonly confirmStructuralChange: boolean;
  readonly onToggleConfirmStructural: () => void;
  readonly validationMessages: readonly string[];
  readonly saving: boolean;
  readonly canSaveDraft: boolean;
  readonly onSaveTemplate: () => void;
  readonly onSaveDraft: () => void;
  readonly onBack: () => void;
}

export function TemplateSummaryStep({
  draft,
  isEditingPublished,
  currentVersion,
  diff,
  confirmStructuralChange,
  onToggleConfirmStructural,
  validationMessages,
  saving,
  canSaveDraft,
  onSaveTemplate,
  onSaveDraft,
  onBack,
}: TemplateSummaryStepProps) {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const totalSets = draft.exercises.reduce((acc, item) => acc + item.sets.length, 0);
  const nextVersion = diff?.requiresVersionIncrement ? currentVersion + 1 : currentVersion;
  const needsConfirmation =
    isEditingPublished && diff?.hasStructuralChange === true && !confirmStructuralChange;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={[readableContentStyle, styles.content]}>
        <ScreenHeader
          title="Resumo do treino"
          subtitle="Etapa 4 de 4 — Confira título, exercícios, séries, repetições e cargas antes de salvar."
          onBack={onBack}
          backLabel="Voltar aos exercícios"
        />

        {validationMessages.length > 0 ? (
          <View style={styles.errorBanner}>
            {validationMessages.map((message) => (
              <Text key={message} accessibilityRole="alert" style={styles.errorText}>
                • {message}
              </Text>
            ))}
          </View>
        ) : null}

        <AppCard highlighted>
          <View style={styles.summaryHeader}>
            <Text style={styles.templateTitle}>
              {draft.title.trim().length > 0 ? draft.title.trim() : 'Sem título informado'}
            </Text>
            {isEditingPublished ? (
              <Text style={styles.versionBadge}>
                {diff?.requiresVersionIncrement
                  ? `v${currentVersion} → v${nextVersion}`
                  : `v${currentVersion}`}
              </Text>
            ) : null}
          </View>
          <View style={styles.figuresRow}>
            <View>
              <Text style={styles.summaryMeta}>Exercícios</Text>
              <Figure value={String(draft.exercises.length)} size={28} />
            </View>
            <View>
              <Text style={styles.summaryMeta}>Séries</Text>
              <Figure value={String(totalSets)} size={28} />
            </View>
          </View>
          <Text style={styles.summaryMeta}>
            {`${draft.exercises.length} exercício(s) · ${totalSets} série(s) configurada(s)`}
          </Text>
          <Text style={styles.prescriptionHint}>
            Os valores abaixo serão salvos como prescrição inicial. Nenhuma referência executada é
            criada até o primeiro Check-in.
          </Text>
          {draft.notes ? <Text style={styles.notes}>{draft.notes}</Text> : null}
        </AppCard>

        {isEditingPublished && diff && diff.requiresVersionIncrement ? (
          <AppCard>
            <Text style={styles.versionTitle}>Versionamento do modelo</Text>
            <Text style={styles.versionText}>
              {`Esta edição atualizará a versão estrutural de v${currentVersion} para v${nextVersion}. Sessões antigas já registradas permanecerão 100% intactas.`}
            </Text>
            <Text style={styles.versionMeta}>
              {`Séries mantidas (IDs estáveis): ${diff.keptTemplateSetIds.length} · Exercícios +${diff.exercisesAdded}/-${diff.exercisesRemoved} · Séries +${diff.setsAdded}/-${diff.setsRemoved}`}
            </Text>
            {diff.hasStructuralChange ? (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: confirmStructuralChange }}
                accessibilityLabel="Confirmar alteração estrutural do modelo"
                onPress={onToggleConfirmStructural}
                style={[
                  styles.checkboxRow,
                  confirmStructuralChange ? styles.checkboxChecked : null,
                ]}
              >
                <Text style={styles.checkboxMark}>{confirmStructuralChange ? '☑' : '☐'}</Text>
                <Text style={styles.checkboxLabel}>
                  Confirmo a alteração estrutural deste modelo (histórico anterior preservado).
                </Text>
              </Pressable>
            ) : null}
          </AppCard>
        ) : null}

        {draft.exercises.map((exercise, index) => (
          <AppCard key={exercise.id ?? `${exercise.exerciseId}-${index}`}>
            <Text style={styles.exerciseTitle}>
              {`Exercício ${index + 1} — ${exercise.exerciseNameSnapshot ?? `Exercício ${index + 1}`}`}
            </Text>
            {exercise.sets.length === 0 ? (
              <Text style={styles.warningText}>Nenhuma série configurada neste exercício.</Text>
            ) : (
              <>
                <SetTokens
                  sets={exercise.sets.map((set) => ({
                    reps: set.initialReps,
                    load: set.initialLoad,
                    unit: set.loadUnit,
                  }))}
                />
                {exercise.sets.map((set, setIndex) => (
                  <Text key={set.id ?? `sum-set-${index}-${setIndex}`} style={styles.setLine}>
                    {`Série ${setIndex + 1}: ${set.initialReps} repetições / ${formatLoadValue(set.initialLoad, set.loadUnit)}`}
                  </Text>
                ))}
              </>
            )}
          </AppCard>
        ))}

        <View style={styles.actions}>
          <AppButton
            label="Salvar treino"
            onPress={onSaveTemplate}
            disabled={saving || validationMessages.length > 0 || needsConfirmation}
            fullWidth
          />
          {canSaveDraft ? (
            <AppButton
              label="Salvar rascunho"
              variant="secondary"
              onPress={onSaveDraft}
              disabled={saving}
              fullWidth
            />
          ) : null}
          <AppButton label="Voltar" variant="ghost" onPress={onBack} fullWidth />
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
    content: {
      padding: spacing.md,
      gap: spacing.md,
      paddingBottom: spacing.xl,
    },
    errorBanner: {
      backgroundColor: colors.dangerSurface,
      borderColor: colors.danger,
      borderWidth: 1,
      borderRadius: radii.md,
      padding: spacing.sm + 4,
      gap: spacing.xs,
    },
    errorText: {
      color: colors.danger,
      fontSize: typography.captionSize,
      fontWeight: '600',
    },
    summaryHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: spacing.sm,
    },
    figuresRow: {
      flexDirection: 'row',
      gap: spacing.group,
    },
    templateTitle: {
      flex: 1,
      color: colors.textPrimary,
      fontFamily: fonts.display,
      fontSize: 28,
      lineHeight: 32,
      textTransform: 'uppercase',
    },
    versionBadge: {
      backgroundColor: colors.accentSoft,
      color: colors.primary,
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radii.full,
      fontSize: typography.captionSize - 1,
      fontWeight: '700',
      overflow: 'hidden',
    },
    summaryMeta: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
      fontWeight: '600',
    },
    prescriptionHint: {
      color: colors.textSecondary,
      fontSize: typography.captionSize - 1,
      lineHeight: 18,
    },
    notes: {
      color: colors.textPrimary,
      fontSize: typography.captionSize,
      fontStyle: 'italic',
    },
    versionTitle: {
      color: colors.warning,
      fontSize: typography.bodySize,
      fontWeight: '700',
    },
    versionText: {
      color: colors.textPrimary,
      fontSize: typography.captionSize,
      lineHeight: 19,
    },
    versionMeta: {
      color: colors.textSecondary,
      fontSize: typography.captionSize - 1,
    },
    checkboxRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      padding: spacing.sm,
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: colors.warning,
      backgroundColor: colors.warningSurface,
      marginTop: spacing.xs,
    },
    checkboxChecked: {
      borderColor: colors.success,
      backgroundColor: colors.successSurface,
    },
    checkboxMark: {
      color: colors.textPrimary,
      fontSize: typography.bodySize + 2,
    },
    checkboxLabel: {
      flex: 1,
      color: colors.textPrimary,
      fontSize: typography.captionSize,
      fontWeight: '600',
    },
    exerciseTitle: {
      color: colors.textPrimary,
      fontFamily: fonts.display,
      fontSize: 21,
      lineHeight: 25,
      textTransform: 'uppercase',
    },
    setLine: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
    },
    warningText: {
      color: colors.warning,
      fontSize: typography.captionSize,
    },
    actions: {
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
  });
}
