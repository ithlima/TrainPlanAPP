import { StyleSheet, Text, View } from 'react-native';

import { fonts, useThemeColors } from '@/theme';

export interface FigureProps {
  readonly value: string;
  readonly unit?: string;
  readonly size?: number;
  readonly color?: string;
  readonly unitColor?: string;
}

/**
 * Métrica numérica em fonte condensada alinhada na linha de base com sua unidade.
 */
export function Figure({ value, unit, size = 22, color, unitColor }: FigureProps) {
  const colors = useThemeColors();
  return (
    <View style={styles.row}>
      <Text
        style={[
          styles.value,
          {
            fontSize: size,
            lineHeight: Math.round(size * 1.18),
            color: color ?? colors.textPrimary,
          },
        ]}
      >
        {value}
      </Text>
      {unit ? (
        <Text style={[styles.unit, { color: unitColor ?? colors.textSecondary }]}>{unit}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  value: {
    fontFamily: fonts.display,
    fontVariant: ['tabular-nums'],
  },
  unit: {
    fontSize: 13,
  },
});
