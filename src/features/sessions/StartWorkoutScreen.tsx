import { useEffect, useState, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppServices } from '@/bootstrap';
import { AppButton, AppCard, AppInput, EmptyState, ScreenHeader } from '@/components';
import { formatCivilDatePtBr, isAppError } from '@/domain';
import type { SessionExecutionView, TemplateLibrarySummary } from '@/domain';
import { fonts, radii, readableContentStyle, spacing, typography, useThemeColors } from '@/theme';
import type { ColorPalette } from '@/theme';

function todayCivilDate(): string {
  const now = new Date();
  return `${String(now.getFullYear())}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate(),
  ).padStart(2, '0')}`;
}

export interface StartWorkoutScreenProps {
  readonly initialDate?: string;
  readonly suggestedTemplateIds?: readonly string[];
  readonly onSessionStarted: (sessionId: string) => void;
  readonly onResumeSession?: (sessionId: string) => void;
  readonly onCreateTemplate?: () => void;
  readonly onBack?: () => void;
}

export function StartWorkoutScreen({
  initialDate,
  suggestedTemplateIds = [],
  onSessionStarted,
  onResumeSession,
  onCreateTemplate,
  onBack,
}: StartWorkoutScreenProps) {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { workoutSessionService, templateLibraryService } = useAppServices();

  const [activeSession, setActiveSession] = useState<SessionExecutionView | null>(null);
  const [templates, setTemplates] = useState<TemplateLibrarySummary[]>([]);
  const [query, setQuery] = useState('');
  const [freeTitle, setFreeTitle] = useState('');
  const [sessionDate, setSessionDate] = useState(() => initialDate ?? todayCivilDate());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackInfo, setFeedbackInfo] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      workoutSessionService.getActiveInProgressSessionView(),
      templateLibraryService.listTemplates({ query, status: 'ACTIVE' }),
    ])
      .then(([currentActive, list]) => {
        if (active) {
          setActiveSession(currentActive);
          setTemplates(list);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setFeedbackError(
            isAppError(error) ? error.userMessage : 'Não foi possível carregar os treinos.',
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
  }, [workoutSessionService, templateLibraryService, query]);

  const handleStartFree = async () => {
    setBusy(true);
    setFeedbackError(null);
    setFeedbackInfo(null);
    try {
      const started = await workoutSessionService.startFreeSession({
        title: freeTitle.trim().length > 0 ? freeTitle : undefined,
        sessionDate: sessionDate.trim(),
      });
      onSessionStarted(started.session.id);
    } catch (error) {
      setFeedbackError(
        isAppError(error) ? error.userMessage : 'Não foi possível iniciar o treino livre.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleStartFromTemplate = async (templateId: string) => {
    setBusy(true);
    setFeedbackError(null);
    setFeedbackInfo(null);
    try {
      const started = await workoutSessionService.startSessionFromTemplate({
        templateId,
        sessionDate: sessionDate.trim(),
      });
      onSessionStarted(started.session.id);
    } catch (error) {
      setFeedbackError(
        isAppError(error)
          ? error.userMessage
          : 'Não foi possível iniciar o treino a partir do modelo.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleInterruptActive = async () => {
    if (!activeSession) {
      return;
    }
    setBusy(true);
    setFeedbackError(null);
    try {
      await workoutSessionService.interruptSession(activeSession.session.id);
      setActiveSession(null);
      setFeedbackInfo('Sessão anterior marcada como interrompida.');
    } catch (error) {
      setFeedbackError(
        isAppError(error) ? error.userMessage : 'Não foi possível interromper a sessão.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={[readableContentStyle, styles.content]}
        keyboardShouldPersistTaps="handled"
      >
        <ScreenHeader
          title="Registrar treino"
          subtitle="Inicie uma sessão livre do zero ou reutilize um modelo salvo."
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

        {activeSession ? (
          <AppCard highlighted>
            <Text style={styles.activeLabel}>Treino em andamento</Text>
            <Text style={styles.activeTitle}>{activeSession.session.workoutTitleSnapshot}</Text>
            <Text style={styles.meta}>
              {`${formatCivilDatePtBr(activeSession.session.sessionDate)} · ${activeSession.completedSetsCount}/${activeSession.totalSetsCount} séries concluídas`}
            </Text>
            <View style={styles.actionsRow}>
              <AppButton
                label="Retomar treino"
                onPress={() => (onResumeSession ?? onSessionStarted)(activeSession.session.id)}
                disabled={busy}
              />
              <AppButton
                label="Interromper treino"
                variant="danger"
                onPress={() => {
                  void handleInterruptActive();
                }}
                disabled={busy}
              />
            </View>
          </AppCard>
        ) : null}

        <AppInput
          label="Data do treino"
          value={sessionDate}
          onChangeText={setSessionDate}
          placeholder="YYYY-MM-DD"
          maxLength={10}
        />

        <AppCard>
          <Text style={styles.sectionTitle}>Fluxo A — Adicionar novo treino</Text>
          <Text style={styles.sectionSubtitle}>
            Monte uma sessão independente do zero, sem precisar selecionar modelo salvo.
          </Text>
          <AppInput
            label="Título do treino livre (opcional)"
            value={freeTitle}
            onChangeText={setFreeTitle}
            placeholder="Ex.: Treino de braços e ombros"
            maxLength={100}
          />
          <AppButton
            label="Adicionar novo treino"
            onPress={() => {
              void handleStartFree();
            }}
            disabled={busy}
            fullWidth
          />
        </AppCard>

        <View style={styles.templateSection}>
          <Text style={styles.sectionTitle}>Fluxo B — Adicionar treino</Text>
          <Text style={styles.sectionSubtitle}>
            Selecione um modelo salvo. As séries virão preenchidas com a última referência executada
            ou com os valores iniciais.
          </Text>

          <AppInput
            label="Pesquisar modelos salvos"
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar por título ou exercício"
          />

          {!loading && templates.length === 0 ? (
            <EmptyState
              title="Nenhum modelo ativo encontrado"
              description="Crie um modelo reutilizável ou inicie um treino livre acima."
              actionLabel={onCreateTemplate ? 'Criar modelo' : undefined}
              onAction={onCreateTemplate}
            />
          ) : (
            [...templates]
              .sort((a, b) => {
                const aSuggested = suggestedTemplateIds.includes(a.template.id) ? 0 : 1;
                const bSuggested = suggestedTemplateIds.includes(b.template.id) ? 0 : 1;
                return aSuggested - bSuggested;
              })
              .map((item) => {
                const isSuggested = suggestedTemplateIds.includes(item.template.id);
                return (
                  <AppCard key={item.template.id} highlighted={isSuggested}>
                    {isSuggested ? (
                      <Text style={styles.activeLabel}>Sugerido para esta data</Text>
                    ) : null}
                    <View style={styles.templateHeader}>
                      <Text style={styles.templateTitle}>{item.template.title}</Text>
                      <Text
                        style={styles.versionBadge}
                      >{`v${item.template.structuralVersion}`}</Text>
                    </View>
                    <Text style={styles.meta}>
                      {`${item.exerciseCount} exercício(s) · ${item.totalPlannedSets} série(s) planejada(s)`}
                    </Text>
                    <Text style={styles.lastRef}>
                      {item.lastExecutionDate
                        ? `Último resultado: ${formatCivilDatePtBr(item.lastExecutionDate)}`
                        : 'Sem execuções anteriores (usará valores iniciais)'}
                    </Text>
                    <AppButton
                      label="Iniciar treino"
                      accessibilityLabel={`Iniciar treino ${item.template.title}`}
                      variant={isSuggested ? 'primary' : 'secondary'}
                      onPress={() => {
                        void handleStartFromTemplate(item.template.id);
                      }}
                      disabled={busy}
                      fullWidth
                    />
                  </AppCard>
                );
              })
          )}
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
    activeLabel: {
      color: colors.primary,
      fontSize: typography.captionSize,
      fontWeight: '700',
    },
    activeTitle: {
      color: colors.textPrimary,
      fontFamily: fonts.display,
      fontSize: 26,
      lineHeight: 30,
      textTransform: 'uppercase',
    },
    sectionTitle: {
      color: colors.textPrimary,
      fontSize: typography.bodySize + 1,
      fontWeight: '700',
    },
    sectionSubtitle: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
      lineHeight: 18,
    },
    templateSection: {
      gap: spacing.sm + 2,
    },
    templateHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: spacing.sm,
    },
    templateTitle: {
      flex: 1,
      color: colors.textPrimary,
      fontSize: typography.bodySize,
      fontWeight: '700',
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
    meta: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
    },
    lastRef: {
      color: colors.primary,
      fontSize: typography.captionSize,
      fontWeight: '600',
    },
    actionsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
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
