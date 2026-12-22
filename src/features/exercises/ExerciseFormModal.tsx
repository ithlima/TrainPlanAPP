import { useState, useMemo } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppServices } from '@/bootstrap';
import { AppButton, AppInput, ChipSelector, ScreenHeader } from '@/components';
import {
  LOAD_MODALITIES,
  LOAD_MODALITY_LABELS,
  SUGGESTED_EQUIPMENTS,
  SUGGESTED_MUSCLE_GROUPS,
  isAppError,
  validateExerciseInput,
} from '@/domain';
import type { Exercise, LoadModality, LoadUnit } from '@/domain';
import { radii, readableContentStyle, spacing, typography, useThemeColors } from '@/theme';
import type { ColorPalette } from '@/theme';

export interface ExerciseFormModalProps {
  readonly visible: boolean;
  readonly editingExercise?: Exercise | null;
  readonly initialName?: string;
  readonly submitLabel?: string;
  readonly onSaved: (exercise: Exercise) => void;
  readonly onCancel: () => void;
}

const MODALITY_OPTIONS = LOAD_MODALITIES.map((value) => ({
  value,
  label: LOAD_MODALITY_LABELS[value],
}));

const UNIT_OPTIONS: readonly { readonly value: LoadUnit; readonly label: string }[] = [
  { value: 'kg', label: 'kg (quilogramas)' },
  { value: 'lb', label: 'lb (libras)' },
];

const MUSCLE_OPTIONS = SUGGESTED_MUSCLE_GROUPS.map((value) => ({ value, label: value }));
const EQUIPMENT_OPTIONS = SUGGESTED_EQUIPMENTS.map((value) => ({ value, label: value }));

interface ExerciseFormBodyProps {
  readonly editingExercise: Exercise | null;
  readonly initialName: string;
  readonly submitLabel?: string;
  readonly onSaved: (exercise: Exercise) => void;
  readonly onCancel: () => void;
}

function ExerciseFormBody({
  editingExercise,
  initialName,
  submitLabel,
  onSaved,
  onCancel,
}: ExerciseFormBodyProps) {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { exerciseService } = useAppServices();

  const [name, setName] = useState(() => editingExercise?.name ?? initialName);
  const [muscleGroup, setMuscleGroup] = useState(() => editingExercise?.muscleGroup ?? '');
  const [equipment, setEquipment] = useState(() => editingExercise?.equipment ?? '');
  const [loadModality, setLoadModality] = useState<LoadModality>(
    () => editingExercise?.loadModality ?? 'EXTERNAL_TOTAL',
  );
  const [defaultLoadUnit, setDefaultLoadUnit] = useState<LoadUnit>(
    () => editingExercise?.defaultLoadUnit ?? 'kg',
  );
  const [notes, setNotes] = useState(() => editingExercise?.notes ?? '');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    const validation = validateExerciseInput({
      name,
      muscleGroup,
      equipment,
      loadModality,
      defaultLoadUnit,
      notes: notes.trim().length > 0 ? notes : null,
    });
    if (!validation.ok) {
      setErrorMessage(validation.error.userMessage);
      return;
    }

    setSaving(true);
    setErrorMessage(null);
    try {
      const saved = editingExercise
        ? await exerciseService.updateExercise(editingExercise.id, validation.value)
        : await exerciseService.createExercise(validation.value);
      onSaved(saved);
    } catch (error) {
      setErrorMessage(
        isAppError(error) ? error.userMessage : 'Não foi possível salvar o exercício agora.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={[readableContentStyle, styles.content]}
        keyboardShouldPersistTaps="handled"
      >
        <ScreenHeader
          title={editingExercise ? 'Editar exercício' : 'Novo exercício'}
          subtitle="Configure os dados do movimento. Você pode usar sugestões ou digitar valores personalizados."
          onBack={onCancel}
          backLabel="Cancelar"
        />

        {errorMessage ? (
          <View style={styles.errorBanner}>
            <Text accessibilityRole="alert" style={styles.errorBannerText}>
              {errorMessage}
            </Text>
          </View>
        ) : null}

        <AppInput
          label="Nome do exercício"
          value={name}
          onChangeText={setName}
          placeholder="Ex.: Búlgaro, Elevação pélvica"
          maxLength={80}
        />

        <View style={styles.section}>
          <AppInput
            label="Grupo muscular"
            value={muscleGroup}
            onChangeText={setMuscleGroup}
            placeholder="Selecione abaixo ou digite personalizado"
            maxLength={50}
          />
          <ChipSelector
            options={MUSCLE_OPTIONS}
            selectedValue={muscleGroup.trim()}
            onSelect={setMuscleGroup}
            accessibilityGroupLabel="Sugestões de grupo muscular"
          />
        </View>

        <View style={styles.section}>
          <AppInput
            label="Equipamento"
            value={equipment}
            onChangeText={setEquipment}
            placeholder="Selecione abaixo ou digite personalizado"
            maxLength={50}
          />
          <ChipSelector
            options={EQUIPMENT_OPTIONS}
            selectedValue={equipment.trim()}
            onSelect={setEquipment}
            accessibilityGroupLabel="Sugestões de equipamento"
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Modalidade de carga</Text>
          <ChipSelector
            options={MODALITY_OPTIONS}
            selectedValue={loadModality}
            onSelect={setLoadModality}
            accessibilityGroupLabel="Modalidade de carga"
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Unidade padrão</Text>
          <ChipSelector
            options={UNIT_OPTIONS}
            selectedValue={defaultLoadUnit}
            onSelect={setDefaultLoadUnit}
            accessibilityGroupLabel="Unidade padrão"
          />
        </View>

        <AppInput
          label="Observações (opcional)"
          value={notes}
          onChangeText={setNotes}
          placeholder="Ex.: Pegada neutra, banco inclinado 30°"
          multiline
          maxLength={500}
        />

        <View style={styles.actions}>
          <AppButton
            label={submitLabel ?? (editingExercise ? 'Salvar alterações' : 'Salvar exercício')}
            onPress={() => {
              void handleSubmit();
            }}
            disabled={saving}
            fullWidth
          />
          <AppButton label="Cancelar" variant="secondary" onPress={onCancel} fullWidth />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export function ExerciseFormModal({
  visible,
  editingExercise = null,
  initialName = '',
  submitLabel,
  onSaved,
  onCancel,
}: ExerciseFormModalProps) {
  const formKey = editingExercise ? `edit-${editingExercise.id}` : `new-${initialName}`;
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCancel}>
      {visible ? (
        <ExerciseFormBody
          key={formKey}
          editingExercise={editingExercise}
          initialName={initialName}
          submitLabel={submitLabel}
          onSaved={onSaved}
          onCancel={onCancel}
        />
      ) : null}
    </Modal>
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
    section: {
      gap: spacing.sm,
    },
    sectionLabel: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
      fontWeight: '600',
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
    actions: {
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
  });
}
