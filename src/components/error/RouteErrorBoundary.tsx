import { useEffect } from 'react';

import { globalErrorReporter } from '@/services';
import { normalizeUnknownError } from '@/utils';

import { ErrorFallbackView } from './ErrorFallbackView';

export interface RouteErrorBoundaryProps {
  readonly error: Error;
  readonly retry: () => Promise<void> | void;
}

export function RouteErrorBoundary({ error, retry }: RouteErrorBoundaryProps) {
  const normalized = normalizeUnknownError(error);

  useEffect(() => {
    globalErrorReporter.reportError(error, 'route-boundary');
  }, [error]);

  return (
    <ErrorFallbackView
      title="Não foi possível carregar esta tela"
      message={normalized.userMessage}
      errorCode={normalized.code}
      onRetry={() => {
        void retry();
      }}
    />
  );
}
