import { Pressable, StyleSheet, Text, View } from 'react-native';

import { radii, spacing, typography, useThemeColors } from '@/theme';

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
  const colors = useThemeColors();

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
              {
                backgroundColor: selected ? colors.accentSoft : colors.inputBackground,
                borderColor: selected ? colors.primary : colors.surfaceBorder,
              },
              pressed ? styles.pressed : null,
            ]}
          >
            <Text
              style={[styles.chipText, { color: selected ? colors.primary : colors.textSecondary }]}
            >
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
    minHeight: 38,
    paddingHorizontal: spacing.item,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.full,
    borderWidth: 1,
    justifyContent: 'center',
  },
  chipText: {
    fontSize: typography.captionSize,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.8,
  },
});
