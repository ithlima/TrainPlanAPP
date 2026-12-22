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
import { formatCivilDatePtBr, isAppError } from '@/domain';
import type { TemplateLibrarySummary, WorkoutTemplateStatus } from '@/domain';
import { fonts, radii, readableContentStyle, spacing, typography, useThemeColors } from '@/theme';
import type { ColorPalette } from '@/theme';

const STATUS_TABS: readonly { readonly value: WorkoutTemplateStatus; readonly label: string }[] = [
  { value: 'ACTIVE', label: 'Ativos' },
  { value: 'DRAFT', label: 'Rascunhos' },
  { value: 'ARCHIVED', label: 'Arquivados' },
];

export interface TemplatesLibraryScreenProps {
  readonly onCreateTemplate: () => void;
  readonly onOpenTemplate: (templateId: string) => void;
  readonly onEditTemplate: (templateId: string) => void;
  readonly onStartSession?: (templateId: string) => void;
  readonly onBack?: () => void;
}

export function TemplatesLibraryScreen({
  onCreateTemplate,
  onOpenTemplate,
  onEditTemplate,
  onStartSession,
  onBack,
}: TemplatesLibraryScreenProps) {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { templateLibraryService } = useAppServices();
  const [statusTab, setStatusTab] = useState<WorkoutTemplateStatus>('ACTIVE');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<TemplateLibrarySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackInfo, setFeedbackInfo] = useState<string | null>(null);

  const loadTemplates = useCallback(async () => {
    setLoading(true);
    try {
      const results = await templateLibraryService.listTemplates({ query, status: statusTab });
      setItems(results);
    } catch (error) {
      setFeedbackError(
        isAppError(error) ? error.userMessage : 'Não foi possível carregar os modelos.',
      );
    } finally {
      setLoading(false);
    }
  }, [templateLibraryService, query, statusTab]);

  useEffect(() => {
    let active = true;
    templateLibraryService
      .listTemplates({ query, status: statusTab })
      .then((results) => {
        if (active) {
          setItems(results);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setFeedbackError(
            isAppError(error) ? error.userMessage : 'Não foi possível carregar os modelos.',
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
  }, [templateLibraryService, query, statusTab]);

  const handleDuplicate = async (summary: TemplateLibrarySummary) => {
    setFeedbackError(null);
    setFeedbackInfo(null);
    try {
      const copy = await templateLibraryService.duplicateTemplate(summary.template.id);
      setFeedbackInfo(`Cópia criada: "${copy.template.title}".`);
      await loadTemplates();
    } catch (error) {
      setFeedbackError(
        isAppError(error) ? error.userMessage : 'Não foi possível duplicar o modelo.',
      );
    }
  };

  const handleArchiveToggle = async (summary: TemplateLibrarySummary) => {
    setFeedbackError(null);
    setFeedbackInfo(null);
    try {
      if (summary.template.status === 'ARCHIVED') {
        await templateLibraryService.unarchiveTemplate(summary.template.id);
        setFeedbackInfo('Modelo reativado.');
      } else {
        await templateLibraryService.archiveTemplate(summary.template.id);
        setFeedbackInfo('Modelo arquivado com histórico preservado.');
      }
      await loadTemplates();
    } catch (error) {
      setFeedbackError(
        isAppError(error) ? error.userMessage : 'Não foi possível atualizar o modelo.',
      );
    }
  };

  const handleDiscardDraft = async (summary: TemplateLibrarySummary) => {
    setFeedbackError(null);
    setFeedbackInfo(null);
    try {
      await templateLibraryService.discardDraft(summary.template.id);
      setFeedbackInfo('Rascunho descartado.');
      await loadTemplates();
    } catch (error) {
      setFeedbackError(
        isAppError(error) ? error.userMessage : 'Não foi possível descartar o rascunho.',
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
          title="Modelos de Treino"
          subtitle="Consulte, pesquise, edite, duplique e arquive suas fichas reutilizáveis."
          onBack={onBack}
        />

        <AppButton label="+ Criar treino" onPress={onCreateTemplate} fullWidth />

        <AppInput
          label="Pesquisar modelos"
          value={query}
          onChangeText={setQuery}
          placeholder="Por título ou exercício (ex.: Costas, Búlgaro)"
        />

        <SegmentedControl
          options={STATUS_TABS}
          value={statusTab}
          onChange={setStatusTab}
          accessibilityGroupLabel="Filtrar modelos por status"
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

        {!loading && items.length === 0 ? (
          <EmptyState
            title="Nenhum modelo encontrado"
            description="Crie seu próprio modelo de treino para reutilizá-lo e acompanhar sua evolução."
            actionLabel={statusTab === 'ACTIVE' ? 'Criar treino' : undefined}
            onAction={statusTab === 'ACTIVE' ? onCreateTemplate : undefined}
          />
        ) : (
          items.map((item) => (
            <AppCard key={item.template.id}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>
                  {item.template.title.trim().length > 0
                    ? item.template.title
                    : 'Rascunho sem título'}
                </Text>
                <Text style={styles.versionBadge}>{`v${item.template.structuralVersion}`}</Text>
              </View>

              <Text style={styles.cardMeta}>
                {`${item.exerciseCount} exercício(s) · ${item.totalPlannedSets} série(s) planejada(s)`}
              </Text>
              <Text style={styles.lastResultText}>
                {item.lastExecutionDate
                  ? `Último resultado: ${formatCivilDatePtBr(item.lastExecutionDate)}`
                  : 'Sem execuções registradas'}
              </Text>

              <View style={styles.actionsRow}>
                {item.template.status === 'ACTIVE' && onStartSession ? (
                  <AppButton
                    label="Iniciar treino"
                    accessibilityLabel={`Iniciar treino ${item.template.title}`}
                    variant="primary"
                    compact
                    onPress={() => onStartSession(item.template.id)}
                  />
                ) : null}
                {item.template.status !== 'DRAFT' ? (
                  <AppButton
                    label="Ver detalhes"
                    accessibilityLabel={`Ver detalhes de ${item.template.title}`}
                    variant={onStartSession ? 'secondary' : 'primary'}
                    compact
                    onPress={() => onOpenTemplate(item.template.id)}
                  />
                ) : null}
                <AppButton
                  label={item.template.status === 'DRAFT' ? 'Retomar rascunho' : 'Editar'}
                  accessibilityLabel={`Editar ${item.template.title}`}
                  variant="secondary"
                  compact
                  onPress={() => onEditTemplate(item.template.id)}
                />
                {item.template.status !== 'DRAFT' ? (
                  <AppButton
                    label="Duplicar"
                    accessibilityLabel={`Duplicar ${item.template.title}`}
                    variant="secondary"
                    compact
                    onPress={() => {
                      void handleDuplicate(item);
                    }}
                  />
                ) : null}
                {item.template.status === 'DRAFT' ? (
                  <AppButton
                    label="Descartar"
                    accessibilityLabel={`Descartar rascunho ${item.template.title}`}
                    variant="danger"
                    compact
                    onPress={() => {
                      void handleDiscardDraft(item);
                    }}
                  />
                ) : (
                  <AppButton
                    label={item.template.status === 'ARCHIVED' ? 'Reativar' : 'Arquivar'}
                    accessibilityLabel={`${item.template.status === 'ARCHIVED' ? 'Reativar' : 'Arquivar'} ${item.template.title}`}
                    variant={item.template.status === 'ARCHIVED' ? 'secondary' : 'danger'}
                    compact
                    onPress={() => {
                      void handleArchiveToggle(item);
                    }}
                  />
                )}
              </View>
            </AppCard>
          ))
        )}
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
    versionBadge: {
      backgroundColor: colors.accentSoft,
      color: colors.primary,
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radii.full,
      fontFamily: fonts.display,
      fontSize: 15,
      overflow: 'hidden',
    },
    cardMeta: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
    },
    lastResultText: {
      color: colors.primary,
      fontSize: typography.captionSize,
      fontWeight: '600',
    },
    actionsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs + 2,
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
