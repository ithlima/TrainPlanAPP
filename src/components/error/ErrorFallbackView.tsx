import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { radii, spacing, touchTargets, typography, useThemeColors } from '@/theme';
import type { ColorPalette } from '@/theme';

export interface ErrorFallbackViewProps {
  readonly title?: string;
  readonly message: string;
  readonly errorCode?: string;
  readonly onRetry?: () => void;
}

export function ErrorFallbackView({
  title = 'Algo deu errado',
  message,
  errorCode,
  onRetry,
}: ErrorFallbackViewProps) {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.badge}>Proteção Global de Erros</Text>
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.title}>
          {title}
        </Text>
        <Text style={styles.message}>{message}</Text>
        {errorCode ? <Text style={styles.code}>Código: {errorCode}</Text> : null}
        {onRetry ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tentar novamente"
            onPress={onRetry}
            style={styles.button}
          >
            <Text style={styles.buttonLabel}>Tentar novamente</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function createStyles(colors: ColorPalette) {
  return StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: colors.background,
      padding: spacing.lg,
    },
    card: {
      width: '100%',
      maxWidth: 420,
      backgroundColor: colors.surface,
      borderColor: colors.surfaceBorder,
      borderWidth: 1,
      borderRadius: radii.lg,
      padding: spacing.lg,
      gap: spacing.sm,
    },
    badge: {
      alignSelf: 'flex-start',
      color: colors.danger,
      backgroundColor: colors.dangerSurface,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
      borderRadius: radii.full,
      fontSize: typography.captionSize,
      fontWeight: '600',
    },
    title: {
      color: colors.textPrimary,
      fontSize: typography.headingSize,
      fontWeight: '700',
    },
    message: {
      color: colors.textSecondary,
      fontSize: typography.bodySize,
      lineHeight: 22,
    },
    code: {
      color: colors.textSecondary,
      fontSize: typography.captionSize,
    },
    button: {
      marginTop: spacing.sm,
      minHeight: touchTargets.minSize,
      borderRadius: radii.md,
      backgroundColor: colors.primary,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: spacing.md,
    },
    buttonLabel: {
      color: colors.primaryText,
      fontSize: typography.bodySize,
      fontWeight: '700',
    },
  });
}
