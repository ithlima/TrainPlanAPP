import { useMemo } from 'react';
import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { radii, spacing, touchTargets, typography, useThemeColors } from '@/theme';
import type { ColorPalette } from '@/theme';

export default function NotFoundScreen() {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <Text accessibilityRole="header" style={styles.title}>
          Tela não encontrada
        </Text>
        <Text style={styles.subtitle}>O caminho solicitado não existe nesta versão inicial.</Text>
        <Link href="/" style={styles.link} accessibilityRole="link">
          Voltar ao início
        </Link>
      </View>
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
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: spacing.lg,
      gap: spacing.md,
    },
    title: {
      color: colors.textPrimary,
      fontSize: typography.headingSize,
      fontWeight: '700',
    },
    subtitle: {
      color: colors.textSecondary,
      fontSize: typography.bodySize,
      textAlign: 'center',
    },
    link: {
      minHeight: touchTargets.minSize,
      lineHeight: touchTargets.minSize,
      backgroundColor: colors.primary,
      color: colors.primaryText,
      paddingHorizontal: spacing.lg,
      borderRadius: radii.md,
      fontWeight: '700',
      overflow: 'hidden',
    },
  });
}
