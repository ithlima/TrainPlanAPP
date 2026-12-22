import { useState, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppButton, AppCard, AppInput, ChipSelector, Figure } from '@/components';
import type {
  ExerciseProgressionSettings,
  LoadUnit,
  ProgressionAnalysisResult,
  ProgressionStatus,
  UpdateProgressionSettingsInput,
} from '@/domain';
import { radii, spacing, typography, useThemeColors } from '@/theme';
import type { ColorPalette } from '@/theme';

const UNIT_OPTIONS: readonly { readonly value: LoadUnit; readonly label: string }[] = [
  { value: 'kg', label: 'kg' },
  { value: 'lb', label: 'lb' },
];

function getStatusColors(
  status: ProgressionStatus,
  colors: ColorPalette,
): { bg: string; fg: string } {
  switch (status) {
    case 'INCREASE':
      return { bg: colors.successSurface, fg: colors.success };
    case 'REEVALUATE':
      return { bg: colors.warningSurface, fg: colors.warning };
    case 'MAINTAIN':
      return { bg: colors.accentSoft, fg: colors.primary };
    case 'INSUFFICIENT_DATA':
      return { bg: colors.surfaceElevated, fg: colors.textSecondary };
  }
}

export interface ProgressionCardProps {
  readonly progression: ProgressionAnalysisResult;
  readonly settings: ExerciseProgressionSettings;
  readonly onSaveSettings: (input: UpdateProgressionSettingsInput) => Promise<void>;
  readonly onDismiss: (signature: string) => Promise<void>;
  readonly onRestore: () => Promise<void>;
}

export function ProgressionCard({
  progression,
  settings,
  onSaveSettings,
  onDismiss,
  onRestore,
}: ProgressionCardProps) {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [configExpanded, setConfigExpanded] = useState(false);
  const [minRepsText, setMinRepsText] = useState(String(settings.targetRepsMin));
  const [maxRepsText, setMaxRepsText] = useState(String(settings.targetRepsMax));
  const [incrementText, setIncrementText] = useState(String(settings.weightIncrement));
  const [selectedUnit, setSelectedUnit] = useState<LoadUnit>(settings.loadUnit);
  const [configError, setConfigError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const badgeStyle = getStatusColors(progression.status, colors);

  const handleToggleConfig = () => {
    if (!configExpanded) {
      setMinRepsText(String(settings.targetRepsMin));
      setMaxRepsText(String(settings.targetRepsMax));
      setIncrementText(String(settings.weightIncrement));
      setSelectedUnit(settings.loadUnit);
      setConfigError(null);
    }
    setConfigExpanded((prev) => !prev);
  };

  const handleSave = async () => {
    setConfigError(null);
    const parsedMin = Number(minRepsText.trim());
    const parsedMax = Number(maxRepsText.trim());
    const parsedInc = Number(incrementText.trim().replace(',', '.'));

    if (!Number.isInteger(parsedMin) || parsedMin < 1 || parsedMin > 999) {
      setConfigError('Informe um limite inferior inteiro entre 1 e 999.');
      return;
    }
    if (!Number.isInteger(parsedMax) || parsedMax < parsedMin || parsedMax > 999) {
      setConfigError('O limite superior deve ser inteiro >= limite inferior (máx. 999).');
      return;
    }
    if (!Number.isFinite(parsedInc) || parsedInc <= 0 || parsedInc > 100) {
      setConfigError('Informe um incremento positivo (máx. 100).');
      return;
    }

    setSaving(true);
    try {
      await onSaveSettings({
        targetRepsMin: parsedMin,
        targetRepsMax: parsedMax,
        weightIncrement: parsedInc,
        loadUnit: selectedUnit,
      });
      setConfigExpanded(false);
    } catch (error) {
      setConfigError(
        error instanceof Error ? error.message : 'Não foi possível salvar a configuração.',
      );
    } finally {
      setSaving(false);
    }
  };

  const percentageText =
    progression.estimatedPercentage === null
      ? 'N/D'
      : `${progression.estimatedPercentage > 0 ? '+' : ''}${progression.estimatedPercentage}%`;

  return (
    <AppCard testID="progression-card">
      <View style={styles.headerRow}>
        <Text style={styles.title}>Análise de progressão</Text>
        <View style={[styles.badge, { backgroundColor: badgeStyle.bg }]}>
          <Text style={[styles.badgeText, { color: badgeStyle.fg }]} testID="progression-status">
            {progression.statusLabel}
          </Text>
        </View>
      </View>

      {progression.isDismissed ? (
        <View style={styles.dismissedBox}>
          <Text style={styles.dismissedText}>
            Você optou por ignorar esta sugestão atual. Ela voltará a aparecer se seu histórico ou
            configuração mudar.
          </Text>
          <AppButton
            label="Mostrar sugestão"
            variant="secondary"
            compact
            onPress={() => {
              void onRestore();
            }}
          />
        </View>
      ) : (
        <>
          <Text style={styles.reasonText}>{progression.reason}</Text>

          <View style={styles.metricsGrid}>
            <View style={styles.metricCell}>
              <Text style={styles.metricLabel}>Carga atual</Text>
              <Figure
                value={
                  progression.currentLoad === null
                    ? '—'
                    : String(progression.currentLoad).replace('.', ',')
                }
                unit={progression.currentLoad === null ? undefined : progression.unit}
                size={24}
              />
            </View>
            <View style={styles.metricCell}>
              <Text style={styles.metricLabel}>Carga sugerida</Text>
              <Figure
                value={
                  progression.suggestedLoad === null
                    ? '—'
                    : String(progression.suggestedLoad).replace('.', ',')
                }
                unit={progression.suggestedLoad === null ? undefined : progression.unit}
                size={24}
              />
            </View>
            <View style={styles.metricCell}>
              <Text style={styles.metricLabel}>Variação est.</Text>
              <Figure value={percentageText} size={22} />
            </View>
            <View style={styles.metricCell}>
              <Text style={styles.metricLabel}>Confiança</Text>
              <Text style={styles.metricValue}>{progression.confidenceLabel}</Text>
            </View>
          </View>

          <Text style={styles.metaText}>
            Sessões consideradas: {progression.sessionsConsideredCount} · Faixa alvo:{' '}
            {progression.targetRepsMin}–{progression.targetRepsMax} reps · Incremento:{' '}
            {progression.weightIncrement} {progression.unit}
          </Text>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Cálculos e justificativa</Text>
            {progression.calculationsExplanation.map((line, index) => (
              <Text key={`calc-${index}`} style={styles.bulletText}>
                • {line}
              </Text>
            ))}
          </View>

          {progression.comparableSessionsUsed.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Histórico utilizado</Text>
              {progression.comparableSessionsUsed.map((ev) => (
                <Text key={ev.sessionId} style={styles.historyLine}>
                  {ev.sessionDate} · {ev.workingLoad} {progression.unit} · reps {ev.minReps}–
                  {ev.maxReps} ({ev.setCount} série(s))
                </Text>
              ))}
            </View>
          ) : null}

          <View style={styles.disclaimerBox}>
            <Text style={styles.disclaimerText}>{progression.disclaimerText}</Text>
          </View>

          <View style={styles.actionsRow}>
            {progression.status !== 'INSUFFICIENT_DATA' ? (
              <AppButton
                label="Ignorar sugestão"
                variant="secondary"
                compact
                onPress={() => {
                  void onDismiss(progression.suggestionSignature);
                }}
              />
            ) : null}
            <AppButton
              label={configExpanded ? 'Fechar configuração' : 'Configurar faixa alvo'}
              variant="secondary"
              compact
              onPress={handleToggleConfig}
            />
          </View>
        </>
      )}

      {configExpanded ? (
        <View style={styles.configBox}>
          <Text style={styles.sectionTitle}>Configuração individual de progressão</Text>
          <View style={styles.inputRow}>
            <View style={styles.inputHalf}>
              <AppInput
                label="Reps mín."
                value={minRepsText}
                onChangeText={setMinRepsText}
                keyboardType="number-pad"
                accessibilityLabel="Repetições mínimas da faixa alvo"
              />
            </View>
            <View style={styles.inputHalf}>
              <AppInput
                label="Reps máx."
                value={maxRepsText}
                onChangeText={setMaxRepsText}
                keyboardType="number-pad"
                accessibilityLabel="Repetições máximas da faixa alvo"
              />
            </View>
          </View>
          <AppInput
            label={`Incremento de peso (${selectedUnit})`}
            value={incrementText}
            onChangeText={setIncrementText}
            keyboardType="decimal-pad"
            accessibilityLabel="Incremento de peso disponível"
          />
          <ChipSelector
            options={UNIT_OPTIONS}
            selectedValue={selectedUnit}
            onSelect={setSelectedUnit}
            accessibilityGroupLabel="Unidade de referência para progressão"
          />
          {configError ? (
            <Text accessibilityRole="alert" style={styles.errorText}>
              {configError}
            </Text>
          ) : null}
          <AppButton
            label={saving ? 'Salvando...' : 'Salvar configuração'}
            onPress={() => {
              void handleSave();
            }}
            disabled={saving}
            fullWidth
          />
        </View>
      ) : null}
    </AppCard>
  );
}

function createStyles(colors: ColorPalette) {
  return StyleSheet.create({
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: spacing.sm,
    },
    title: {
      color: colors.textPrimary,
      fontSize: typography.headingSize - 2,
      fontWeight: '700',
      flex: 1,
    },
    badge: {
      paddingHorizontal: spacing.sm + 2,
      paddingVertical: spacing.xs,
      borderRadius: radii.full,
    },
    badgeText: {
      fontSize: typography.captionSize - 1,
      fontWeight: '700',
    },
    reasonText: {
      color: colors.textPrimary,
      fontSize: typography.bodySize,
      lineHeight: 21,
    },
    metricsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    metricCell: {
      width: '47%',
      backgroundColor: colors.background,
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: colors.surfaceBorder,
      padding: spacing.sm,
      gap: 2,
    },
    metricLabel: {
      color: colors.textSecondary,
      fontSize: typography.captionSize - 1,
    },
    metricValue: {
      color: colors.textPrimary,
      fontSize: typography.bodySize + 1,
      fontWeight: '700',
    },
    metaText: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
    },
    section: {
      gap: spacing.xs,
      borderTopWidth: 1,
      borderTopColor: colors.surfaceBorder,
      paddingTop: spacing.sm,
    },
    sectionTitle: {
      color: colors.textPrimary,
      fontSize: typography.captionSize,
      fontWeight: '700',
    },
    bulletText: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
      lineHeight: 19,
    },
    historyLine: {
      color: colors.textSecondary,
      fontSize: typography.captionSize - 1,
    },
    disclaimerBox: {
      backgroundColor: colors.background,
      borderRadius: radii.sm,
      borderLeftWidth: 3,
      borderLeftColor: colors.primary,
      padding: spacing.sm,
    },
    disclaimerText: {
      color: colors.textSecondary,
      fontSize: typography.captionSize - 1,
      fontStyle: 'italic',
    },
    actionsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    dismissedBox: {
      backgroundColor: colors.background,
      borderRadius: radii.md,
      padding: spacing.sm,
      gap: spacing.sm,
    },
    dismissedText: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
    },
    configBox: {
      borderTopWidth: 1,
      borderTopColor: colors.surfaceBorder,
      paddingTop: spacing.md,
      gap: spacing.sm,
    },
    inputRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    inputHalf: {
      flex: 1,
    },
    errorText: {
      color: colors.danger,
      fontSize: typography.captionSize,
      fontWeight: '600',
    },
  });
}
