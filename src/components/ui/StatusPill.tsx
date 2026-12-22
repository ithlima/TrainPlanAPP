import { StyleSheet, Text, View } from 'react-native';

import { radii, spacing, typography, useThemeColors } from '@/theme';

export type StatusPillTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger';

export interface StatusPillProps {
  readonly label: string;
  readonly tone?: StatusPillTone;
  readonly testID?: string;
}

export function StatusPill({ label, tone = 'neutral', testID }: StatusPillProps) {
  const colors = useThemeColors();

  const palette =
    tone === 'primary'
      ? { bg: colors.accentSoft, fg: colors.primary }
      : tone === 'success'
        ? { bg: colors.successSurface, fg: colors.success }
        : tone === 'warning'
          ? { bg: colors.warningSurface, fg: colors.warning }
          : tone === 'danger'
            ? { bg: colors.dangerSurface, fg: colors.danger }
            : { bg: colors.surfaceElevated, fg: colors.textSecondary };

  return (
    <View style={[styles.pill, { backgroundColor: palette.bg }]}>
      <Text testID={testID} style={[styles.text, { color: palette.fg }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    minHeight: 28,
    paddingHorizontal: spacing.item,
    paddingVertical: 4,
    borderRadius: radii.full,
    alignSelf: 'flex-start',
    justifyContent: 'center',
  },
  text: {
    fontSize: typography.captionSize,
    fontWeight: '600',
  },
});
