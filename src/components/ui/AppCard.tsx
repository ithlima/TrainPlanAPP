import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { getCardElevation, radii, spacing, useTheme } from '@/theme';

export interface AppCardProps {
  readonly children: ReactNode;
  readonly highlighted?: boolean;
  readonly testID?: string;
}

export function AppCard({ children, highlighted = false, testID }: AppCardProps) {
  const { colors, scheme } = useTheme();
  return (
    <View
      testID={testID}
      style={[
        styles.card,
        getCardElevation(scheme),
        { backgroundColor: colors.surface },
        highlighted ? { borderColor: colors.primary, borderWidth: 1.5 } : null,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.card,
    padding: spacing.md,
    gap: spacing.sm,
  },
});
