import { useState, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton, AppCard, AppInput, ChipSelector, ScreenHeader } from '@/components';
import {
  moveItem,
  parseDecimalLoadInput,
  parsePositiveIntegerRepsInput,
  renumberSets,
} from '@/domain';
import type { LoadUnit, TemplateExerciseDraft, TemplateSetDraft } from '@/domain';
import { fonts, radii, readableContentStyle, spacing, typography, useThemeColors } from '@/theme';
import type { ColorPalette } from '@/theme';

interface EditableSetRow {
  readonly key: string;
  readonly id?: string;
  readonly repsText: string;
  readonly loadText: string;
  readonly loadUnit: LoadUnit;
  readonly error: string | null;
}

const UNIT_OPTIONS: readonly { readonly value: LoadUnit; readonly label: string }[] = [
  { value: 'kg', label: 'kg' },
  { value: 'lb', label: 'lb' },
];

export interface TemplateExerciseSetsEditorProps {
  readonly exercise: TemplateExerciseDraft;
  readonly exerciseNumber: number;
  readonly onSave: (updated: TemplateExerciseDraft) => void;
  readonly onBack: () => void;
}

function toEditableRows(exercise: TemplateExerciseDraft): EditableSetRow[] {
  return exercise.sets.map((set, index) => ({
    key: set.id ?? `draft-set-${exercise.exerciseId}-${index}`,
    id: set.id,
    repsText: String(set.initialReps),
    loadText: String(set.initialLoad).replace('.', ','),
    loadUnit: set.loadUnit,
    error: null,
  }));
}

export function TemplateExerciseSetsEditor({
  exercise,
  exerciseNumber,
  onSave,
  onBack,
}: TemplateExerciseSetsEditorProps) {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const defaultUnit: LoadUnit = exercise.defaultUnitSnapshot ?? 'kg';
  const [rows, setRows] = useState<EditableSetRow[]>(() => toEditableRows(exercise));
  const [notes, setNotes] = useState(exercise.notes ?? '');
  const [nextKey, setNextKey] = useState(1);
  const [formError, setFormError] = useState<string | null>(null);

  const exerciseName = exercise.exerciseNameSnapshot ?? `Exercício ${exerciseNumber}`;

  const handleAddSet = () => {
    const previous = rows[rows.length - 1];
    setRows((current) => [
      ...current,
      {
        key: `new-set-${Date.now()}-${nextKey}`,
        repsText: previous?.repsText ?? '10',
        loadText: previous?.loadText ?? '0',
        loadUnit: previous?.loadUnit ?? defaultUnit,
        error: null,
      },
    ]);
    setNextKey((value) => value + 1);
    setFormError(null);
  };

  const handleRemoveSet = (index: number) => {
    setRows((current) => current.filter((_, itemIndex) => itemIndex !== index));
  };

  const handleMoveSet = (fromIndex: number, toIndex: number) => {
    setRows((current) => moveItem(current, fromIndex, toIndex));
  };

  const handleChangeField = (
    index: number,
    patch: Partial<Pick<EditableSetRow, 'repsText' | 'loadText' | 'loadUnit'>>,
  ) => {
    setRows((current) =>
      current.map((row, itemIndex) =>
        itemIndex === index ? { ...row, ...patch, error: null } : row,
      ),
    );
  };

  const handleSaveExercise = () => {
    if (rows.length === 0) {
      setFormError('Adicione ao menos 1 série para este exercício.');
      return;
    }

    let hasError = false;
    const validatedSets: TemplateSetDraft[] = [];

    const validatedRows = rows.map((row, index) => {
      const repsParsed = parsePositiveIntegerRepsInput(row.repsText);
      if (!repsParsed.ok) {
        hasError = true;
        return { ...row, error: repsParsed.error.userMessage };
      }
      const loadParsed = parseDecimalLoadInput(row.loadText);
      if (!loadParsed.ok) {
        hasError = true;
        return { ...row, error: loadParsed.error.userMessage };
      }
      validatedSets.push({
        id: row.id,
        setOrder: index + 1,
        initialReps: repsParsed.value,
        initialLoad: loadParsed.value,
        loadUnit: row.loadUnit,
      });
      return { ...row, error: null };
    });

    if (hasError) {
      setRows(validatedRows);
      setFormError('Corrija os valores destacados antes de salvar o exercício.');
      return;
    }

    setFormError(null);
    onSave({
      ...exercise,
      notes: notes.trim().length > 0 ? notes.trim() : null,
      sets: renumberSets(validatedSets),
    });
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={[readableContentStyle, styles.content]}
        keyboardShouldPersistTaps="handled"
      >
        <ScreenHeader
          title={`Exercício ${exerciseNumber} — ${exerciseName}`}
          subtitle="Configure repetições, carga (aceita vírgula ou ponto) e unidade de cada série individualmente."
          onBack={onBack}
          backLabel="Voltar à lista"
        />

        {formError ? (
          <View style={styles.errorBanner}>
            <Text accessibilityRole="alert" style={styles.errorBannerText}>
              {formError}
            </Text>
          </View>
        ) : null}

        {rows.length === 0 ? (
          <AppCard>
            <Text style={styles.emptySetsText}>
              Nenhuma série configurada ainda. Adicione quantas séries desejar.
            </Text>
          </AppCard>
        ) : (
          rows.map((row, index) => (
            <AppCard key={row.key} highlighted={row.error !== null}>
              <View style={styles.setHeader}>
                <Text style={styles.setTitle}>{`Série ${index + 1}`}</Text>
                <View style={styles.setControls}>
                  <AppButton
                    label="↑"
                    accessibilityLabel={`Subir Série ${index + 1}`}
                    variant="secondary"
                    compact
                    disabled={index === 0}
                    onPress={() => handleMoveSet(index, index - 1)}
                  />
                  <AppButton
                    label="↓"
                    accessibilityLabel={`Descer Série ${index + 1}`}
                    variant="secondary"
                    compact
                    disabled={index === rows.length - 1}
                    onPress={() => handleMoveSet(index, index + 1)}
                  />
                  <AppButton
                    label="Excluir série"
                    accessibilityLabel={`Excluir Série ${index + 1}`}
                    variant="danger"
                    compact
                    onPress={() => handleRemoveSet(index)}
                  />
                </View>
              </View>

              <View style={styles.inputsRow}>
                <View style={styles.inputCol}>
                  <AppInput
                    label="Repetições"
                    accessibilityLabel={`Repetições Série ${index + 1}`}
                    value={row.repsText}
                    onChangeText={(text) => handleChangeField(index, { repsText: text })}
                    keyboardType="number-pad"
                    placeholder="12"
                  />
                </View>
                <View style={styles.inputCol}>
                  <AppInput
                    label="Carga"
                    accessibilityLabel={`Carga Série ${index + 1}`}
                    value={row.loadText}
                    onChangeText={(text) => handleChangeField(index, { loadText: text })}
                    keyboardType="decimal-pad"
                    placeholder="10"
                  />
                </View>
              </View>

              <View style={styles.unitRow}>
                <Text style={styles.unitLabel}>Unidade de peso</Text>
                <ChipSelector
                  options={UNIT_OPTIONS}
                  selectedValue={row.loadUnit}
                  onSelect={(unit) => handleChangeField(index, { loadUnit: unit })}
                  accessibilityGroupLabel={`Unidade da Série ${index + 1}`}
                />
              </View>

              {row.error ? (
                <Text accessibilityRole="alert" style={styles.inlineError}>
                  {row.error}
                </Text>
              ) : null}
            </AppCard>
          ))
        )}

        <AppButton label="+ Adicionar série" variant="secondary" onPress={handleAddSet} fullWidth />

        <AppInput
          label="Observações do exercício (opcional)"
          value={notes}
          onChangeText={setNotes}
          placeholder="Ex.: Descanso de 90s, execução controlada"
          multiline
          maxLength={500}
        />

        <View style={styles.footerActions}>
          <AppButton label="Salvar exercício" onPress={handleSaveExercise} fullWidth />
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
    },
    errorBannerText: {
      color: colors.danger,
      fontSize: typography.captionSize,
      fontWeight: '600',
    },
    emptySetsText: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
      textAlign: 'center',
    },
    setHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: spacing.sm,
      flexWrap: 'wrap',
    },
    setTitle: {
      color: colors.textPrimary,
      fontFamily: fonts.display,
      fontSize: 22,
      lineHeight: 26,
      textTransform: 'uppercase',
    },
    setControls: {
      flexDirection: 'row',
      gap: spacing.xs,
      flexWrap: 'wrap',
    },
    inputsRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    inputCol: {
      flex: 1,
    },
    unitRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    unitLabel: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
      fontWeight: '600',
    },
    inlineError: {
      color: colors.danger,
      fontSize: typography.captionSize,
    },
    footerActions: {
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
  });
}
