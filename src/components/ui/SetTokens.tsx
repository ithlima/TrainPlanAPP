import { StyleSheet, Text, View } from 'react-native';

import { fonts, useThemeColors } from '@/theme';

export interface SetTokenItem {
  readonly reps: number;
  readonly load: number;
  readonly unit?: string;
}

export interface SetTokenTone {
  readonly fill: string;
  readonly ink: string;
  readonly muted: string;
}

export interface SetTokensProps {
  readonly sets: readonly SetTokenItem[];
  readonly unit?: string;
  readonly tone?: SetTokenTone;
  readonly max?: number;
}

function formatCompactNumber(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return String(rounded).replace('.', ',');
}

/**
 * Assinatura visual do protótipo Lovable: "reps × carga" estampado em fonte condensada.
 */
export function SetTokens({ sets, unit, tone, max }: SetTokensProps) {
  const colors = useThemeColors();
  const palette = tone ?? {
    fill: colors.surfaceElevated,
    ink: colors.textPrimary,
    muted: colors.textSecondary,
  };
  const shown = max ? sets.slice(0, max) : sets;

  const accessibilityLabel = sets
    .map((item) => {
      const resolvedUnit = item.unit ?? unit ?? '';
      const unitSuffix = resolvedUnit ? ` ${resolvedUnit}` : '';
      return `${item.reps} repetições com ${formatCompactNumber(item.load)}${unitSuffix}`;
    })
    .join(', ');

  return (
    <View style={styles.row} accessible accessibilityLabel={accessibilityLabel}>
      {shown.map((item, idx) => (
        <View key={idx} style={[styles.token, { backgroundColor: palette.fill }]}>
          <Text style={[styles.value, { color: palette.ink }]}>{item.reps}</Text>
          <Text style={[styles.times, { color: palette.muted }]}>×</Text>
          <Text style={[styles.value, { color: palette.ink }]}>
            {formatCompactNumber(item.load)}
          </Text>
        </View>
      ))}
      {max && sets.length > max ? (
        <Text style={[styles.more, { color: palette.muted }]}>+{sets.length - max}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    alignItems: 'center',
  },
  token: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  value: {
    fontFamily: fonts.display,
    fontSize: 17,
    lineHeight: 21,
    fontVariant: ['tabular-nums'],
  },
  times: {
    fontSize: 12,
  },
  more: {
    fontSize: 13,
    alignSelf: 'center',
    marginLeft: 2,
  },
});
