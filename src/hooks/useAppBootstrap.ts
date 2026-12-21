import { useEffect, useState } from 'react';

import type { AppError } from '@/domain';
import { globalErrorReporter, installGlobalRuntimeErrorHandler } from '@/services';

export interface AppBootstrapState {
  readonly isReady: boolean;
  readonly appName: string;
  readonly modeLabel: string;
  readonly lastError: AppError | null;
}

export function useAppBootstrap(): AppBootstrapState {
  const [lastError, setLastError] = useState<AppError | null>(null);

  useEffect(() => {
    const unsubscribe = globalErrorReporter.subscribe((entry) => {
      setLastError(entry.error);
    });
    const uninstallRuntime = installGlobalRuntimeErrorHandler(globalErrorReporter);

    return () => {
      uninstallRuntime();
      unsubscribe();
    };
  }, []);

  return {
    isReady: true,
    appName: 'AcadMarjor',
    modeLabel: 'Modo 100% Offline',
    lastError,
  };
}
