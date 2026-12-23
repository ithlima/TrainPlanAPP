import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppServices } from '@/bootstrap';
import { AppCard, AppIcon, ScreenHeader, SegmentedControl } from '@/components';
import type { AppIconName } from '@/components';
import { isAppError } from '@/domain';
import {
  hairline,
  readableContentStyle,
  spacing,
  TAB_BAR_CLEARANCE,
  touchTargets,
  typography,
  useTheme,
  useThemeColors,
} from '@/theme';
import type { ThemePreference } from '@/theme';

const THEME_OPTIONS: readonly { readonly value: ThemePreference; readonly label: string }[] = [
  { value: 'system', label: 'Sistema' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Escuro' },
];

interface LocalSummary {
  readonly exercisesCount: number;
  readonly templatesCount: number;
  readonly completedSessionsCount: number;
  readonly lastCompletedDate: string | null;
}

interface MenuRowProps {
  readonly icon: AppIconName;
  readonly label: string;
  readonly detail?: string;
  readonly onPress?: () => void;
  readonly first?: boolean;
}

function MenuRow({ icon, label, detail, onPress, first = false }: MenuRowProps) {
  const colors = useThemeColors();
  const content = (
    <>
      <AppIcon name={icon} size={20} color={colors.primary} />
      <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>{label}</Text>
      {detail ? (
        <Text style={[styles.rowDetail, { color: colors.textSecondary }]}>{detail}</Text>
      ) : null}
      {onPress ? <AppIcon name="chevronRight" size={16} color={colors.textSecondary} /> : null}
    </>
  );

  const separatorStyle = first
    ? null
    : { borderTopWidth: hairline, borderTopColor: colors.surfaceBorder };

  if (!onPress) {
    return <View style={[styles.row, separatorStyle]}>{content}</View>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.row, separatorStyle, pressed ? styles.pressed : null]}
    >
      {content}
    </Pressable>
  );
}

export interface SettingsScreenProps {
  readonly refreshTick?: number;
  readonly onOpenExercises: () => void;
  readonly onOpenTemplates: () => void;
  readonly onOpenWeeklySchedule: () => void;
  readonly onOpenAnalytics: () => void;
  readonly onOpenBackup: () => void;
}

export function SettingsScreen({
  refreshTick = 0,
  onOpenExercises,
  onOpenTemplates,
  onOpenWeeklySchedule,
  onOpenAnalytics,
  onOpenBackup,
}: SettingsScreenProps) {
  const { exerciseService, templateLibraryService, sessionReadModelService } = useAppServices();
  const { preference, scheme, setPreference, colors } = useTheme();

  const [summary, setSummary] = useState<LocalSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      exerciseService.searchExercises({ status: 'ACTIVE' }),
      templateLibraryService.listTemplates({ status: 'ACTIVE' }),
      sessionReadModelService.getDashboardIndicators(),
    ])
      .then(([exercises, templates, indicators]) => {
        if (active) {
          setSummary({
            exercisesCount: exercises.length,
            templatesCount: templates.length,
            completedSessionsCount: indicators.totalCompletedSessions,
            lastCompletedDate: indicators.lastCompletedDate,
          });
          setErrorMessage(null);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setErrorMessage(
            isAppError(error) ? error.userMessage : 'Não foi possível carregar o resumo local.',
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
  }, [exerciseService, templateLibraryService, sessionReadModelService, refreshTick]);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={[readableContentStyle, styles.content]}>
        <ScreenHeader
          title="Perfil e Configurações"
          subtitle="Preferências locais, resumo do diário e backup 100% offline."
        />

        <AppCard>
          <Text style={[styles.groupTitle, { color: colors.textSecondary }]}>Aparência</Text>
          <SegmentedControl
            options={THEME_OPTIONS}
            value={preference}
            onChange={setPreference}
            accessibilityGroupLabel="Selecionar tema visual"
          />
          <Text style={[styles.hintText, { color: colors.textSecondary }]}>
            Tema ativo: {scheme === 'dark' ? 'Escuro' : 'Claro'}
          </Text>
        </AppCard>

        <AppCard testID="settings-local-summary">
          <Text style={[styles.groupTitle, { color: colors.textSecondary }]}>
            Resumo do diário local
          </Text>
          {loading ? (
            <ActivityIndicator color={colors.primary} />
          ) : errorMessage ? (
            <Text accessibilityRole="alert" style={{ color: colors.danger }}>
              {errorMessage}
            </Text>
          ) : summary ? (
            <>
              <MenuRow
                first
                icon="dumbbell"
                label="Exercícios ativos"
                detail={String(summary.exercisesCount)}
              />
              <MenuRow icon="list" label="Modelos ativos" detail={String(summary.templatesCount)} />
              <MenuRow
                icon="check"
                label="Sessões concluídas"
                detail={String(summary.completedSessionsCount)}
              />
              <MenuRow
                icon="history"
                label="Última atividade"
                detail={summary.lastCompletedDate ?? 'Nenhuma'}
              />
            </>
          ) : null}
        </AppCard>

        <AppCard>
          <Text style={[styles.groupTitle, { color: colors.textSecondary }]}>Gestão do treino</Text>
          <MenuRow first icon="dumbbell" label="Catálogo de exercícios" onPress={onOpenExercises} />
          <MenuRow icon="list" label="Biblioteca de modelos" onPress={onOpenTemplates} />
          <MenuRow icon="calendar" label="Programação semanal" onPress={onOpenWeeklySchedule} />
          <MenuRow icon="chart" label="Análise de desempenho" onPress={onOpenAnalytics} />
        </AppCard>

        <AppCard>
          <Text style={[styles.groupTitle, { color: colors.textSecondary }]}>
            Dados e portabilidade
          </Text>
          <MenuRow
            first
            icon="backup"
            label="Backup e restauração"
            detail="JSON / CSV"
            onPress={onOpenBackup}
          />
        </AppCard>

        <AppCard>
          <Text style={[styles.groupTitle, { color: colors.textSecondary }]}>
            Sobre o aplicativo
          </Text>
          <MenuRow first icon="home" label="Nome" detail="EvoluSet" />
          <MenuRow icon="chart" label="Slogan" detail="Seu treino. Sua evolução." />
          <MenuRow icon="check" label="Versão" detail="1.0.0" />
          <MenuRow icon="moon" label="Operação" detail="100% offline · custo zero" />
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
  groupTitle: {
    fontSize: typography.captionSize,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  hintText: {
    fontSize: typography.captionSize - 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: touchTargets.minSize + 4,
    gap: spacing.item,
    paddingVertical: spacing.xs,
  },
  rowLabel: {
    flex: 1,
    fontSize: typography.bodySize + 1,
    fontWeight: '600',
  },
  rowDetail: {
    fontSize: typography.captionSize,
  },
  pressed: {
    opacity: 0.72,
  },
});
