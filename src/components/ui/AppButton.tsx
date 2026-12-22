import { Pressable, StyleSheet, Text } from 'react-native';

import { fonts, radii, spacing, touchTargets, usePlatePalette, useThemeColors } from '@/theme';

import { AppIcon } from './AppIcon';
import type { AppIconName } from './AppIcon';

export type AppButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'plate';

export interface AppButtonProps {
  readonly label: string;
  readonly onPress: () => void;
  readonly variant?: AppButtonVariant;
  readonly disabled?: boolean;
  readonly accessibilityLabel?: string;
  readonly compact?: boolean;
  readonly fullWidth?: boolean;
  readonly icon?: AppIconName;
}

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  accessibilityLabel,
  compact = false,
  fullWidth = false,
  icon,
}: AppButtonProps) {
  const colors = useThemeColors();
  const plate = usePlatePalette();

  const surfaceStyle =
    variant === 'primary'
      ? { backgroundColor: colors.primary, borderColor: 'transparent' }
      : variant === 'plate'
        ? { backgroundColor: plate.accent, borderColor: 'transparent' }
        : variant === 'secondary'
          ? { backgroundColor: colors.surfaceElevated, borderColor: 'transparent' }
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
        variant === 'danger' ? styles.dangerBorder : null,
        disabled ? styles.disabled : null,
        pressed && !disabled ? styles.pressed : null,
      ]}
    >
      {icon ? <AppIcon name={icon} size={compact ? 16 : 18} color={textColor} /> : null}
      <Text
        numberOfLines={1}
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
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: touchTargets.minSize,
    minWidth: touchTargets.minSize,
    borderRadius: radii.control,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dangerBorder: {
    borderWidth: 1,
  },
  regular: {
    minHeight: touchTargets.primaryButton,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  compact: {
    minHeight: 42,
    paddingHorizontal: spacing.item,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.control - 2,
  },
  fullWidth: {
    width: '100%',
  },
  disabled: {
    opacity: 0.42,
  },
  pressed: {
    opacity: 0.8,
  },
  label: {
    fontFamily: fonts.display,
    fontSize: 19,
    lineHeight: 24,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  labelCompact: {
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: 0.45,
  },
  labelDisabled: {
    opacity: 0.8,
  },
});
