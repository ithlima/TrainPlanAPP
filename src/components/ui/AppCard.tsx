import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, radii, spacing } from '@/theme';

export interface AppCardProps {
  readonly children: ReactNode;
  readonly highlighted?: boolean;
}

export function AppCard({ children, highlighted = false }: AppCardProps) {
  return <View style={[styles.card, highlighted ? styles.highlighted : null]}>{children}</View>;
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
