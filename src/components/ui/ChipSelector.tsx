import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '@/theme';

export interface ChipOption<TValue extends string> {
  readonly value: TValue;
  readonly label: string;
}

export interface ChipSelectorProps<TValue extends string> {
  readonly options: readonly ChipOption<TValue>[];
  readonly selectedValue: TValue | null;
  readonly onSelect: (value: TValue) => void;
  readonly accessibilityGroupLabel?: string;
}

export function ChipSelector<TValue extends string>({
  options,
  selectedValue,
  onSelect,
  accessibilityGroupLabel,
}: ChipSelectorProps<TValue>) {
  return (
    <View style={styles.row} accessibilityLabel={accessibilityGroupLabel}>
      {options.map((option) => {
        const selected = option.value === selectedValue;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            onPress={() => onSelect(option.value)}
            style={({ pressed }) => [
              styles.chip,
              selected ? styles.chipSelected : null,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={[styles.chipText, selected ? styles.chipTextSelected : null]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.full,
    backgroundColor: colors.inputBackground,
    borderColor: colors.surfaceBorder,
    borderWidth: 1,
    justifyContent: 'center',
  },
  chipSelected: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.primary,
  },
  chipText: {
    color: colors.textSecondary,
    fontSize: typography.captionSize,
    fontWeight: '600',
  },
  chipTextSelected: {
    color: colors.primary,
  },
  pressed: {
    opacity: 0.8,
  },
});
