import { useState } from 'react';
import type { KeyboardTypeOptions } from 'react-native';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { radii, spacing, touchTargets, typography, useThemeColors } from '@/theme';

export interface AppInputProps {
  readonly label: string;
  readonly value: string;
  readonly onChangeText: (text: string) => void;
  readonly placeholder?: string;
  readonly error?: string | null;
  readonly multiline?: boolean;
  readonly keyboardType?: KeyboardTypeOptions;
  readonly maxLength?: number;
  readonly accessibilityLabel?: string;
  readonly autoFocus?: boolean;
  readonly onBlur?: () => void;
}

export function AppInput({
  label,
  value,
  onChangeText,
  placeholder,
  error,
  multiline = false,
  keyboardType = 'default',
  maxLength,
  accessibilityLabel,
  autoFocus = false,
  onBlur,
}: AppInputProps) {
  const colors = useThemeColors();
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
      <TextInput
        accessibilityLabel={accessibilityLabel ?? label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        multiline={multiline}
        keyboardType={keyboardType}
        maxLength={maxLength}
        autoFocus={autoFocus}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          onBlur?.();
        }}
        style={[
          styles.input,
          {
            backgroundColor: colors.inputBackground,
            borderColor: error ? colors.danger : focused ? colors.primary : 'transparent',
            borderWidth: error || focused ? 2 : 0,
            color: colors.textPrimary,
          },
          multiline ? styles.multiline : null,
        ]}
      />
      {error ? (
        <Text accessibilityRole="alert" style={[styles.errorText, { color: colors.danger }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  label: {
    fontSize: typography.captionSize,
    fontWeight: '600',
  },
  input: {
    minHeight: touchTargets.inputHeight,
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    fontSize: typography.bodySize,
  },
  multiline: {
    minHeight: 84,
    textAlignVertical: 'top',
  },
  errorText: {
    fontSize: typography.captionSize,
  },
});
