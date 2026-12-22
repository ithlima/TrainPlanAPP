import { Pressable, StyleSheet, Text } from 'react-native';

import { radii, spacing, touchTargets, typography, usePlatePalette, useThemeColors } from '@/theme';

export type AppButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'plate';

export interface AppButtonProps {
  readonly label: string;
  readonly onPress: () => void;
  readonly variant?: AppButtonVariant;
  readonly disabled?: boolean;
  readonly accessibilityLabel?: string;
  readonly compact?: boolean;
  readonly fullWidth?: boolean;
}

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  accessibilityLabel,
  compact = false,
  fullWidth = false,
}: AppButtonProps) {
  const colors = useThemeColors();
  const plate = usePlatePalette();

  const surfaceStyle =
    variant === 'primary'
      ? { backgroundColor: colors.primary, borderColor: colors.primary }
      : variant === 'plate'
        ? { backgroundColor: plate.accent, borderColor: plate.accent }
        : variant === 'secondary'
          ? { backgroundColor: colors.surfaceElevated, borderColor: colors.surfaceBorder }
          : variant === 'danger'
            ? { backgroundColor: colors.dangerSurface, borderColor: colors.danger }
            : { backgroundColor: 'transparent', borderColor: 'transparent' };

  const textColor =
    variant === 'primary'
      ? colors.primaryText
      : variant === 'plate'
        ? plate.onAccent
        : variant === 'secondary'
          ? colors.textPrimary
          : variant === 'danger'
            ? colors.danger
            : colors.primary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        compact ? styles.compact : styles.regular,
        fullWidth ? styles.fullWidth : null,
        surfaceStyle,
        disabled ? styles.disabled : null,
        pressed && !disabled ? styles.pressed : null,
      ]}
    >
      <Text
        style={[
          styles.label,
          compact ? styles.labelCompact : null,
          { color: textColor },
          disabled ? styles.labelDisabled : null,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: touchTargets.minSize,
    minWidth: touchTargets.minSize,
    borderRadius: radii.control,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  regular: {
    minHeight: 48,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  compact: {
    minHeight: 40,
    paddingHorizontal: spacing.item,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.sm,
  },
  fullWidth: {
    width: '100%',
  },
  disabled: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.82,
  },
  label: {
    fontSize: typography.bodySize,
    fontWeight: '700',
  },
  labelCompact: {
    fontSize: typography.captionSize,
  },
  labelDisabled: {
    opacity: 0.8,
  },
});
