import { StyleSheet, Text, View } from 'react-native';

import { parseCivilDateParts } from '@/domain';
import { fonts, useThemeColors } from '@/theme';

const MONTHS_SHORT: readonly string[] = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
];

export interface DateBlockProps {
  readonly date: string;
}

/**
 * Bloco de data estilo protótipo Lovable: dia estampado sobre mês abreviado.
 */
export function DateBlock({ date }: DateBlockProps) {
  const colors = useThemeColors();
  const { day, month } = parseCivilDateParts(date);
  const monthLabel = MONTHS_SHORT[month - 1] ?? '';

  return (
    <View style={styles.block}>
      <Text style={[styles.day, { color: colors.textPrimary }]}>{day}</Text>
      <Text style={[styles.month, { color: colors.textSecondary }]}>{monthLabel}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    width: 44,
    alignItems: 'center',
  },
  day: {
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 30,
    fontVariant: ['tabular-nums'],
  },
  month: {
    fontSize: 13,
  },
});
