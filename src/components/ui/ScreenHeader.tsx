import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fonts, spacing, touchTargets, typography, useThemeColors } from '@/theme';

import { AppIcon } from './AppIcon';

export interface ScreenHeaderProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly onBack?: () => void;
  readonly backLabel?: string;
  readonly rightAction?: ReactNode;
}

export function ScreenHeader({
  title,
  subtitle,
  onBack,
  backLabel = 'Voltar',
  rightAction,
}: ScreenHeaderProps) {
  const colors = useThemeColors();

  return (
    <View style={styles.container}>
      {onBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={backLabel}
          onPress={onBack}
          style={({ pressed }) => [styles.backButton, pressed ? styles.pressed : null]}
        >
          <AppIcon name="chevronLeft" size={18} color={colors.primary} />
          <Text style={[styles.backText, { color: colors.primary }]}>{backLabel}</Text>
        </Pressable>
      ) : null}
      <View style={styles.titleRow}>
        <View style={styles.titleBlock}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{subtitle}</Text>
          ) : null}
        </View>
        {rightAction ? <View style={styles.rightWrap}>{rightAction}</View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: touchTargets.minSize,
    alignSelf: 'flex-start',
    justifyContent: 'center',
    paddingRight: spacing.sm,
  },
  backText: {
    fontSize: typography.bodySize,
    fontWeight: '600',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.item,
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  rightWrap: {
    alignSelf: 'center',
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  subtitle: {
    fontSize: typography.bodySize,
    lineHeight: 20,
  },
  pressed: {
    opacity: 0.65,
  },
});
