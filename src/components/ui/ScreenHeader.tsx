import { Pressable, StyleSheet, Text, View } from 'react-native';

import { spacing, touchTargets, typography, useThemeColors } from '@/theme';

export interface ScreenHeaderProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly onBack?: () => void;
  readonly backLabel?: string;
}

export function ScreenHeader({ title, subtitle, onBack, backLabel = 'Voltar' }: ScreenHeaderProps) {
  const colors = useThemeColors();

  return (
    <View style={styles.container}>
      {onBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={backLabel}
          onPress={onBack}
          style={styles.backButton}
        >
          <Text style={[styles.backText, { color: colors.primary }]}>← {backLabel}</Text>
        </Pressable>
      ) : null}
      <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>
        {title}
      </Text>
      {subtitle ? (
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{subtitle}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  backButton: {
    minHeight: touchTargets.minSize,
    alignSelf: 'flex-start',
    justifyContent: 'center',
    paddingRight: spacing.sm,
  },
  backText: {
    fontSize: typography.captionSize + 1,
    fontWeight: '700',
  },
  title: {
    fontSize: typography.titleSize - 2,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: typography.captionSize,
    lineHeight: 19,
  },
});
