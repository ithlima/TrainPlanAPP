import { Component, type ErrorInfo, type ReactNode } from 'react';

import type { AppError } from '@/domain';
import { globalErrorReporter, type GlobalErrorReporter } from '@/services';
import { normalizeUnknownError } from '@/utils';

import { ErrorFallbackView } from './ErrorFallbackView';

export interface GlobalErrorBoundaryProps {
  readonly children: ReactNode;
  readonly reporter?: GlobalErrorReporter;
  readonly onReset?: () => void;
}

interface GlobalErrorBoundaryState {
  readonly error: AppError | null;
}

export class GlobalErrorBoundary extends Component<
  GlobalErrorBoundaryProps,
  GlobalErrorBoundaryState
> {
  public override state: GlobalErrorBoundaryState = {
    error: null,
  };

  public static getDerivedStateFromError(error: unknown): GlobalErrorBoundaryState {
    return { error: normalizeUnknownError(error) };
  }

  public override componentDidCatch(error: Error, _errorInfo: ErrorInfo): void {
    const reporter = this.props.reporter ?? globalErrorReporter;
    reporter.reportError(error, 'render-boundary');
  }

  private readonly handleRetry = (): void => {
    this.setState({ error: null });
    this.props.onReset?.();
  };

  public override render(): ReactNode {
    if (this.state.error) {
      return (
        <ErrorFallbackView
          message={this.state.error.userMessage}
          errorCode={this.state.error.code}
          onRetry={this.handleRetry}
        />
      );
    }

    return this.props.children;
  }
}
