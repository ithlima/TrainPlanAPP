import { useEffect, useState, useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppServices } from '@/bootstrap';
import { AppButton, AppInput, EmptyState, ScreenHeader } from '@/components';
import { LOAD_MODALITY_LABELS } from '@/domain';
import type { Exercise } from '@/domain';
import { radii, readableContentStyle, spacing, typography, useThemeColors } from '@/theme';
import type { ColorPalette } from '@/theme';

import { ExerciseFormModal } from './ExerciseFormModal';

export interface ExercisePickerModalProps {
  readonly visible: boolean;
  readonly onSelectExercise: (exercise: Exercise) => void;
  readonly onClose: () => void;
}

export function ExercisePickerModal({
  visible,
  onSelectExercise,
  onClose,
}: ExercisePickerModalProps) {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { exerciseService } = useAppServices();
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateInline, setShowCreateInline] = useState(false);

  useEffect(() => {
    if (!visible) {
      return;
    }
    let active = true;
    exerciseService
      .searchExercises({ query, status: 'ACTIVE' })
      .then((results) => {
        if (active) {
          setItems(results);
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
  }, [visible, exerciseService, query]);

  const handleCreatedInline = (created: Exercise) => {
    setShowCreateInline(false);
    setQuery('');
    onSelectExercise(created);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safeArea}>
        <View style={[readableContentStyle, styles.container]}>
          <ScreenHeader
            title="Adicionar exercícios"
            subtitle="Selecione um exercício cadastrado ou crie um novo sem perder o treino atual."
            onBack={onClose}
            backLabel="Fechar"
          />

          <AppInput
            label="Pesquisar exercício"
            value={query}
            onChangeText={setQuery}
            placeholder="Ex.: búlgaro, elevação, extensora"
          />

          <AppButton
            label="Cadastrar novo exercício"
            variant="secondary"
            onPress={() => setShowCreateInline(true)}
            fullWidth
          />

          <ScrollView contentContainerStyle={styles.list}>
            {!loading && items.length === 0 ? (
              <EmptyState
                title="Nenhum exercício encontrado"
                description="Você pode cadastrar um exercício personalizado agora mesmo."
                actionLabel="Cadastrar agora"
                onAction={() => setShowCreateInline(true)}
              />
            ) : (
              items.map((exercise) => (
                <Pressable
                  key={exercise.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Selecionar ${exercise.name}`}
                  onPress={() => onSelectExercise(exercise)}
                  style={({ pressed }) => [styles.item, pressed ? styles.itemPressed : null]}
                >
                  <View style={styles.itemBody}>
                    <Text style={styles.itemTitle}>{exercise.name}</Text>
                    <Text style={styles.itemMeta}>
                      {exercise.muscleGroup} · {exercise.equipment} ·{' '}
                      {LOAD_MODALITY_LABELS[exercise.loadModality]} ({exercise.defaultLoadUnit})
                    </Text>
                  </View>
                  <Text style={styles.addBadge}>+ Adicionar</Text>
                </Pressable>
              ))
            )}
          </ScrollView>
        </View>

        <ExerciseFormModal
          visible={showCreateInline}
          initialName={query.trim()}
          submitLabel="Salvar e adicionar"
          onSaved={handleCreatedInline}
          onCancel={() => setShowCreateInline(false)}
        />
      </SafeAreaView>
    </Modal>
  );
}

function createStyles(colors: ColorPalette) {
  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    container: {
      flex: 1,
      padding: spacing.md,
      gap: spacing.sm + 4,
    },
    list: {
      gap: spacing.sm,
      paddingBottom: spacing.xl,
    },
    item: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderColor: colors.surfaceBorder,
      borderWidth: 1,
      borderRadius: radii.md,
      padding: spacing.md,
      gap: spacing.sm,
    },
    itemPressed: {
      opacity: 0.82,
    },
    itemBody: {
      flex: 1,
      gap: spacing.xs,
    },
    itemTitle: {
      color: colors.textPrimary,
      fontSize: typography.bodySize,
      fontWeight: '700',
    },
    itemMeta: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
    },
    addBadge: {
      color: colors.primary,
      fontSize: typography.captionSize,
      fontWeight: '700',
    },
  });
}
