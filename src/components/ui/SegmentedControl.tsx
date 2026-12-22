import { Pressable, StyleSheet, Text, View } from 'react-native';

import { getCardElevation, useTheme } from '@/theme';

export interface SegmentedOption<T extends string> {
  readonly value: T;
  readonly label: string;
}

export interface SegmentedControlProps<T extends string> {
  readonly options: readonly SegmentedOption<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly accessibilityGroupLabel?: string;
}

/**
 * Controle segmentado estilo iOS/Lovable. Mantém `accessibilityRole="button"` por opção
 * para total compatibilidade com leitores de tela e testes RNTL.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityGroupLabel,
}: SegmentedControlProps<T>) {
  const { colors, scheme } = useTheme();

  return (
    <View
      accessibilityLabel={accessibilityGroupLabel}
      style={[styles.track, { backgroundColor: colors.surfaceElevated }]}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.segment,
              selected
                ? [
                    styles.selectedSegment,
                    { backgroundColor: colors.surface },
                    getCardElevation(scheme),
                  ]
                : null,
              pressed && !selected ? styles.pressed : null,
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.label,
                {
                  color: selected ? colors.textPrimary : colors.textSecondary,
                  fontWeight: selected ? '700' : '600',
                },
              ]}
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
  track: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 3,
    gap: 3,
  },
  segment: {
    flex: 1,
    minHeight: 40,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  selectedSegment: {
    minHeight: 40,
  },
  label: {
    fontSize: 13,
  },
  pressed: {
    opacity: 0.72,
  },
});
