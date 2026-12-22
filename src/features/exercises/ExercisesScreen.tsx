import { useCallback, useEffect, useState, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppServices } from '@/bootstrap';
import {
  AppButton,
  AppCard,
  AppInput,
  EmptyState,
  ScreenHeader,
  SegmentedControl,
} from '@/components';
import { LOAD_MODALITY_LABELS, isAppError } from '@/domain';
import type { Exercise, ExerciseStatus } from '@/domain';
import { fonts, radii, readableContentStyle, spacing, typography, useThemeColors } from '@/theme';
import type { ColorPalette } from '@/theme';

import { ExerciseFormModal } from './ExerciseFormModal';

type StatusFilter = ExerciseStatus | 'ALL';

const STATUS_OPTIONS: readonly { readonly value: StatusFilter; readonly label: string }[] = [
  { value: 'ACTIVE', label: 'Ativos' },
  { value: 'ARCHIVED', label: 'Arquivados' },
  { value: 'ALL', label: 'Todos' },
];

export interface ExercisesScreenProps {
  readonly onBack?: () => void;
  readonly onOpenAnalytics?: (exerciseId: string) => void;
}

export function ExercisesScreen({ onBack, onOpenAnalytics }: ExercisesScreenProps) {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { exerciseService } = useAppServices();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ACTIVE');
  const [items, setItems] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<Exercise | null>(null);

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const results = await exerciseService.searchExercises({ query, status: statusFilter });
      setItems(results);
    } catch (error) {
      setFeedbackError(
        isAppError(error) ? error.userMessage : 'Não foi possível carregar os exercícios.',
      );
    } finally {
      setLoading(false);
    }
  }, [exerciseService, query, statusFilter]);

  useEffect(() => {
    let active = true;
    exerciseService
      .searchExercises({ query, status: statusFilter })
      .then((results) => {
        if (active) {
          setItems(results);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setFeedbackError(
            isAppError(error) ? error.userMessage : 'Não foi possível carregar os exercícios.',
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
  }, [exerciseService, query, statusFilter]);

  const handleToggleArchive = async (exercise: Exercise) => {
    setFeedbackError(null);
    try {
      if (exercise.status === 'ACTIVE') {
        await exerciseService.archiveExercise(exercise.id);
      } else {
        await exerciseService.unarchiveExercise(exercise.id);
      }
      await loadItems();
    } catch (error) {
      setFeedbackError(
        isAppError(error) ? error.userMessage : 'Não foi possível atualizar o exercício.',
      );
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={[readableContentStyle, styles.content]}
        keyboardShouldPersistTaps="handled"
      >
        <ScreenHeader
          title="Exercícios"
          subtitle="Cadastre, pesquise, edite e arquive movimentos do seu catálogo pessoal."
          onBack={onBack}
        />

        <AppButton
          label="+ Novo exercício"
          onPress={() => {
            setEditing(null);
            setModalVisible(true);
          }}
          fullWidth
        />

        <AppInput
          label="Pesquisar exercícios"
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar por nome (ex.: elevacao, bulgaro)"
        />

        <SegmentedControl
          options={STATUS_OPTIONS}
          value={statusFilter}
          onChange={setStatusFilter}
          accessibilityGroupLabel="Filtrar status dos exercícios"
        />

        {feedbackError ? (
          <View style={styles.errorBanner}>
            <Text accessibilityRole="alert" style={styles.errorText}>
              {feedbackError}
            </Text>
          </View>
        ) : null}

        {!loading && items.length === 0 ? (
          <EmptyState
            title="Nenhum exercício encontrado"
            description="Cadastre exercícios personalizados para montar seus modelos de treino."
            actionLabel="Criar primeiro exercício"
            onAction={() => {
              setEditing(null);
              setModalVisible(true);
            }}
          />
        ) : (
          items.map((exercise) => (
            <AppCard key={exercise.id}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>{exercise.name}</Text>
                <Text
                  style={[
                    styles.statusBadge,
                    exercise.status === 'ARCHIVED' ? styles.statusArchived : styles.statusActive,
                  ]}
                >
                  {exercise.status === 'ARCHIVED' ? 'Arquivado' : 'Ativo'}
                </Text>
              </View>
              <Text style={styles.cardMeta}>
                {exercise.muscleGroup} · {exercise.equipment}
              </Text>
              <Text style={styles.cardMeta}>
                {LOAD_MODALITY_LABELS[exercise.loadModality]} · Unidade padrão:{' '}
                {exercise.defaultLoadUnit}
              </Text>
              {exercise.notes ? <Text style={styles.notes}>{exercise.notes}</Text> : null}
              <View style={styles.actionsRow}>
                {onOpenAnalytics ? (
                  <AppButton
                    label="Evolução"
                    accessibilityLabel={`Ver evolução de ${exercise.name}`}
                    variant="secondary"
                    compact
                    onPress={() => onOpenAnalytics(exercise.id)}
                  />
                ) : null}
                <AppButton
                  label="Editar"
                  accessibilityLabel={`Editar ${exercise.name}`}
                  variant="secondary"
                  compact
                  onPress={() => {
                    setEditing(exercise);
                    setModalVisible(true);
                  }}
                />
                <AppButton
                  label={exercise.status === 'ACTIVE' ? 'Arquivar' : 'Reativar'}
                  accessibilityLabel={`${exercise.status === 'ACTIVE' ? 'Arquivar' : 'Reativar'} ${exercise.name}`}
                  variant={exercise.status === 'ACTIVE' ? 'danger' : 'secondary'}
                  compact
                  onPress={() => {
                    void handleToggleArchive(exercise);
                  }}
                />
              </View>
            </AppCard>
          ))
        )}
      </ScrollView>

      <ExerciseFormModal
        visible={modalVisible}
        editingExercise={editing}
        onSaved={() => {
          setModalVisible(false);
          setEditing(null);
          void loadItems();
        }}
        onCancel={() => {
          setModalVisible(false);
          setEditing(null);
        }}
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
    cardTitle: {
      flex: 1,
      color: colors.textPrimary,
      fontFamily: fonts.display,
      fontSize: 22,
      lineHeight: 26,
      textTransform: 'uppercase',
    },
    statusBadge: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radii.full,
      fontSize: typography.captionSize - 1,
      fontWeight: '700',
      overflow: 'hidden',
    },
    statusActive: {
      backgroundColor: colors.successSurface,
      color: colors.success,
    },
    statusArchived: {
      backgroundColor: colors.warningSurface,
      color: colors.warning,
    },
    cardMeta: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
    },
    notes: {
      color: colors.textPrimary,
      fontSize: typography.captionSize,
      fontStyle: 'italic',
    },
    actionsRow: {
      flexDirection: 'row',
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
  });
}
