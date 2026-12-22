import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { ErrorFallbackView } from '@/components/error/ErrorFallbackView';
import type { AppError } from '@/domain';
import { spacing, typography, useThemeColors } from '@/theme';
import type { ColorPalette } from '@/theme';
import { normalizeUnknownError } from '@/utils';

import { initializeAppServices } from './createAppServices';
import type { AppServices } from './createAppServices';

const AppServicesContext = createContext<AppServices | null>(null);

export interface AppServicesProviderProps {
  readonly children: ReactNode;
  /** Permite injetar serviços pré-configurados em testes RNTL com SQLite real. */
  readonly services?: AppServices;
}

export function AppServicesProvider({ children, services: injected }: AppServicesProviderProps) {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [loadedServices, setLoadedServices] = useState<AppServices | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (injected) {
      return;
    }

    let active = true;
    initializeAppServices()
      .then((ready) => {
        if (active) {
          setLoadedServices(ready);
          setError(null);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(normalizeUnknownError(cause, 'ERR-INT-001'));
        }
      });

    return () => {
      active = false;
    };
  }, [injected, attempt]);

  const services = injected ?? loadedServices;

  if (!injected && error) {
    return (
      <ErrorFallbackView
        title="Erro ao abrir o banco local"
        message={error.userMessage}
        errorCode={error.code}
        onRetry={() => {
          setError(null);
          setAttempt((prev) => prev + 1);
        }}
      />
    );
  }

  if (!services) {
    return (
      <View style={styles.loadingContainer} accessibilityLabel="Carregando dados locais">
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Preparando banco local offline...</Text>
      </View>
    );
  }

  return <AppServicesContext.Provider value={services}>{children}</AppServicesContext.Provider>;
}

export function useAppServices(): AppServices {
  const context = useContext(AppServicesContext);
  if (!context) {
    throw new Error('useAppServices deve ser utilizado dentro de AppServicesProvider.');
  }
  return context;
}

function createStyles(colors: ColorPalette) {
  return StyleSheet.create({
    loadingContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: colors.background,
      gap: spacing.md,
      padding: spacing.lg,
    },
    loadingText: {
      color: colors.textSecondary,
      fontSize: typography.bodySize,
    },
  });
}
