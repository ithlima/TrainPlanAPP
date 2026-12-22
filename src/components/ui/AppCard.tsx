import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, radii, spacing } from '@/theme';

export interface AppCardProps {
  readonly children: ReactNode;
  readonly highlighted?: boolean;
  readonly testID?: string;
}

export function AppCard({ children, highlighted = false, testID }: AppCardProps) {
  return (
    <View testID={testID} style={[styles.card, highlighted ? styles.highlighted : null]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  highlighted: {
    borderColor: colors.primary,
    borderWidth: 1.5,
  },
});
