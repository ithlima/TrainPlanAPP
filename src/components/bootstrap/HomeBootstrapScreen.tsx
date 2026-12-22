import { useMemo } from 'react';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { radii, spacing, typography, useThemeColors } from '@/theme';
import type { ColorPalette } from '@/theme';

import { BrandMarkSvg } from '../BrandMarkSvg';
import { AppButton } from '../ui/AppButton';

const CHECK_BADGES = [
  'Modo 100% Offline',
  'TypeScript Strict',
  'Harness Engineering Ativo',
] as const;

export function HomeBootstrapScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <BrandMarkSvg size={80} />

        <Text accessibilityRole="header" style={styles.title}>
          AcadMarjor
        </Text>
        <Text style={styles.subtitle}>Diário pessoal de musculação</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Base inicial verificada</Text>
          <View style={styles.badges}>
            {CHECK_BADGES.map((label) => (
              <View key={label} style={styles.badge}>
                <Text style={styles.badgeText}>{label}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.navCard}>
          <AppButton label="Calendário" onPress={() => router.push('/calendar')} fullWidth />
          <AppButton
            label="Programação semanal"
            variant="secondary"
            onPress={() => router.push('/calendar/schedule')}
            fullWidth
          />
          <AppButton
            label="Registrar treino"
            variant="secondary"
            onPress={() => router.push('/sessions/start')}
            fullWidth
          />
          <AppButton
            label="Histórico de sessões"
            variant="secondary"
            onPress={() => router.push('/sessions')}
            fullWidth
          />
          <AppButton
            label="Criar treino"
            variant="secondary"
            onPress={() => router.push('/templates/create')}
            fullWidth
          />
          <AppButton
            label="Modelos de Treino"
            variant="secondary"
            onPress={() => router.push('/templates')}
            fullWidth
          />
          <AppButton
            label="Análise de desempenho"
            variant="secondary"
            onPress={() => router.push('/analytics')}
            fullWidth
          />
          <AppButton
            label="Exercícios"
            variant="secondary"
            onPress={() => router.push('/exercises')}
            fullWidth
          />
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
    container: {
      flexGrow: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.lg,
      gap: spacing.md,
    },
    title: {
      color: colors.textPrimary,
      fontSize: typography.titleSize,
      fontWeight: '700',
      marginTop: spacing.xs,
    },
    subtitle: {
      color: colors.textSecondary,
      fontSize: typography.bodySize,
      textAlign: 'center',
    },
    card: {
      width: '100%',
      maxWidth: 360,
      marginTop: spacing.sm,
      backgroundColor: colors.surface,
      borderColor: colors.surfaceBorder,
      borderWidth: 1,
      borderRadius: radii.lg,
      padding: spacing.lg,
      gap: spacing.md,
    },
    cardTitle: {
      color: colors.textPrimary,
      fontSize: typography.bodySize,
      fontWeight: '600',
      textAlign: 'center',
    },
    badges: {
      gap: spacing.sm,
    },
    badge: {
      backgroundColor: colors.successSurface,
      borderRadius: radii.md,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      alignItems: 'center',
    },
    badgeText: {
      color: colors.success,
      fontSize: typography.captionSize,
      fontWeight: '600',
    },
    navCard: {
      width: '100%',
      maxWidth: 360,
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
  });
}
