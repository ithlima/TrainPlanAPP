import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, spacing, touchTargets, typography } from '@/theme';

export interface ScreenHeaderProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly onBack?: () => void;
  readonly backLabel?: string;
}

export function ScreenHeader({ title, subtitle, onBack, backLabel = 'Voltar' }: ScreenHeaderProps) {
  return (
    <View style={styles.container}>
      {onBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={backLabel}
          onPress={onBack}
          style={styles.backButton}
        >
          <Text style={styles.backText}>← {backLabel}</Text>
        </Pressable>
      ) : null}
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  backButton: {
    minHeight: touchTargets.minSize - 8,
    alignSelf: 'flex-start',
    justifyContent: 'center',
  },
  backText: {
    color: colors.primary,
    fontSize: typography.captionSize,
    fontWeight: '600',
  },
  title: {
    color: colors.textPrimary,
    fontSize: typography.headingSize + 2,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: typography.captionSize,
    lineHeight: 19,
  },
});
