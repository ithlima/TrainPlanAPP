import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { GlobalErrorBoundary } from '@/components';
import { useAppBootstrap } from '@/hooks/useAppBootstrap';
import { colors } from '@/theme';

export { RouteErrorBoundary as ErrorBoundary } from '@/components/error/RouteErrorBoundary';

export default function RootLayout() {
  useAppBootstrap();

  return (
    <GlobalErrorBoundary>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
          }}
        />
      </SafeAreaProvider>
    </GlobalErrorBoundary>
  );
}
