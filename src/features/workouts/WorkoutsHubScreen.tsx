import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppServices } from '@/bootstrap';
import { AppButton, AppCard, AppIcon, ScreenHeader, StatusPill } from '@/components';
import { isAppError } from '@/domain';
import type { SessionExecutionView, TemplateLibrarySummary } from '@/domain';
import {
  fonts,
  getCardElevation,
  hairline,
  radii,
  readableContentStyle,
  spacing,
  TAB_BAR_CLEARANCE,
  touchTargets,
  typography,
  useTheme,
} from '@/theme';

export interface WorkoutsHubScreenProps {
  readonly refreshTick?: number;
  readonly onAddFreeWorkout: () => void;
  readonly onAddFromTemplate: () => void;
  readonly onOpenActiveSession: (sessionId: string) => void;
  readonly onCreateTemplate: () => void;
  readonly onOpenTemplatesLibrary: () => void;
  readonly onOpenTemplateDetail: (templateId: string) => void;
  readonly onOpenExercises: () => void;
  readonly onOpenAnalytics: () => void;
}

export function WorkoutsHubScreen({
  refreshTick = 0,
  onAddFreeWorkout,
  onAddFromTemplate,
  onOpenActiveSession,
  onCreateTemplate,
  onOpenTemplatesLibrary,
  onOpenTemplateDetail,
  onOpenExercises,
  onOpenAnalytics,
}: WorkoutsHubScreenProps) {
  const { templateLibraryService, workoutSessionService } = useAppServices();
  const { colors, scheme } = useTheme();

  const [templates, setTemplates] = useState<TemplateLibrarySummary[]>([]);
  const [activeSession, setActiveSession] = useState<SessionExecutionView | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      templateLibraryService.listTemplates({ status: 'ACTIVE' }),
      workoutSessionService.getActiveInProgressSessionView(),
    ])
      .then(([list, inProgress]) => {
        if (active) {
          setTemplates(list);
          setActiveSession(inProgress);
          setErrorMessage(null);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setErrorMessage(
            isAppError(error)
              ? error.userMessage
              : 'Não foi possível carregar seus treinos e modelos.',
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
  }, [templateLibraryService, workoutSessionService, refreshTick]);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={[readableContentStyle, styles.content]}>
        <ScreenHeader
          title="Treinos"
          subtitle="Inicie uma sessão do zero, reutilize modelos salvos ou monte novas fichas."
        />

        {errorMessage ? (
          <View
            style={[
              styles.errorBanner,
              { backgroundColor: colors.dangerSurface, borderColor: colors.danger },
            ]}
          >
            <Text accessibilityRole="alert" style={[styles.errorText, { color: colors.danger }]}>
              {errorMessage}
            </Text>
          </View>
        ) : null}

        {activeSession ? (
          <AppCard highlighted testID="workouts-active-session-card">
            <StatusPill label="Sessão em andamento" tone="warning" />
            <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
              {activeSession.session.workoutTitleSnapshot}
            </Text>
            <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
              {activeSession.completedSetsCount} de {activeSession.totalSetsCount} séries concluídas
            </Text>
            <AppButton
              label="Continuar treino"
              fullWidth
              onPress={() => onOpenActiveSession(activeSession.session.id)}
            />
          </AppCard>
        ) : null}

        <View style={styles.optionList}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Adicionar novo treino"
            onPress={onAddFreeWorkout}
            style={({ pressed }) => [
              styles.bigOption,
              { backgroundColor: colors.surface },
              getCardElevation(scheme),
              pressed ? styles.pressed : null,
            ]}
          >
            <View style={[styles.iconBox, { backgroundColor: colors.primary }]}>
              <AppIcon name="plus" size={24} color={colors.primaryText} />
            </View>
            <View style={styles.optionBody}>
              <Text style={[styles.optionTitle, { color: colors.textPrimary }]}>
                Adicionar novo treino
              </Text>
              <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
                Começar uma sessão livre do zero
              </Text>
            </View>
            <AppIcon name="chevronRight" size={18} color={colors.textSecondary} />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Adicionar treino"
            onPress={onAddFromTemplate}
            style={({ pressed }) => [
              styles.bigOption,
              { backgroundColor: colors.surface },
              getCardElevation(scheme),
              pressed ? styles.pressed : null,
            ]}
          >
            <View style={[styles.iconBox, { backgroundColor: colors.accentSoft }]}>
              <AppIcon name="list" size={24} color={colors.primary} />
            </View>
            <View style={styles.optionBody}>
              <Text style={[styles.optionTitle, { color: colors.textPrimary }]}>
                Adicionar treino
              </Text>
              <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
                Selecionar um modelo salvo com referências
              </Text>
            </View>
            <AppIcon name="chevronRight" size={18} color={colors.textSecondary} />
          </Pressable>
        </View>

        <AppCard>
          <View style={styles.rowBetween}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Modelos salvos ({templates.length})
            </Text>
            <AppButton label="Ver todos" variant="ghost" compact onPress={onOpenTemplatesLibrary} />
          </View>

          {loading ? (
            <ActivityIndicator color={colors.primary} />
          ) : templates.length === 0 ? (
            <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
              Nenhum modelo ativo ainda. Crie sua primeira ficha reutilizável abaixo.
            </Text>
          ) : (
            templates.slice(0, 4).map((item, idx) => (
              <Pressable
                key={item.template.id}
                accessibilityRole="button"
                accessibilityLabel={`Abrir modelo ${item.template.title}`}
                onPress={() => onOpenTemplateDetail(item.template.id)}
                style={({ pressed }) => [
                  styles.templateRow,
                  idx > 0
                    ? { borderTopWidth: hairline, borderTopColor: colors.surfaceBorder }
                    : null,
                  pressed ? styles.pressed : null,
                ]}
              >
                <View style={styles.optionBody}>
                  <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
                    {item.template.title}
                  </Text>
                  <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
                    {item.exerciseCount} exercício(s) · {item.totalPlannedSets} série(s)
                    {item.lastExecutionDate ? ` · Último: ${item.lastExecutionDate}` : ''}
                  </Text>
                </View>
                <AppIcon name="chevronRight" size={16} color={colors.textSecondary} />
              </Pressable>
            ))
          )}

          <AppButton label="Criar treino" fullWidth onPress={onCreateTemplate} />
        </AppCard>

        <AppCard>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            Gestão do catálogo
          </Text>
          <AppButton
            label="Catálogo de exercícios"
            variant="secondary"
            fullWidth
            onPress={onOpenExercises}
          />
          <AppButton
            label="Análise de desempenho e gráficos"
            variant="secondary"
            fullWidth
            onPress={onOpenAnalytics}
          />
        </AppCard>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    padding: spacing.margin,
    gap: spacing.md,
    paddingBottom: TAB_BAR_CLEARANCE,
  },
  optionList: {
    gap: spacing.item,
  },
  bigOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.card,
    minHeight: 92,
  },
  iconBox: {
    width: 56,
    height: 56,
    borderRadius: radii.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionBody: {
    flex: 1,
    gap: 2,
  },
  optionTitle: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 26,
    textTransform: 'uppercase',
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 26,
    textTransform: 'uppercase',
  },
  cardTitle: {
    fontSize: typography.bodySize + 1,
    fontWeight: '700',
  },
  mutedText: {
    fontSize: typography.captionSize,
  },
  templateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    minHeight: touchTargets.minSize,
    gap: spacing.sm,
  },
  pressed: {
    opacity: 0.72,
  },
  errorBanner: {
    borderWidth: 1,
    borderRadius: radii.control,
    padding: spacing.item,
  },
  errorText: {
    fontSize: typography.captionSize,
    fontWeight: '600',
  },
});
