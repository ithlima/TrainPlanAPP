import type { AppError } from '@/domain';
import { normalizeUnknownError } from '@/utils';

export type ErrorSource = 'render-boundary' | 'route-boundary' | 'runtime-global' | 'manual';

export interface ReportedErrorEntry {
  readonly error: AppError;
  readonly source: ErrorSource;
  readonly reportedAt: string;
}

export type ErrorListener = (entry: ReportedErrorEntry) => void;

type GlobalErrorHandler = (error: unknown, isFatal?: boolean) => void;

interface ReactNativeErrorUtilsLike {
  getGlobalHandler?: () => GlobalErrorHandler;
  setGlobalHandler?: (handler: GlobalErrorHandler) => void;
}

const MAX_RETAINED_ERRORS = 50;

export class GlobalErrorReporter {
  private entries: ReportedErrorEntry[] = [];
  private listeners = new Set<ErrorListener>();

  public reportError(error: unknown, source: ErrorSource): AppError {
    const normalized = normalizeUnknownError(error);
    const entry: ReportedErrorEntry = {
      error: normalized,
      source,
      reportedAt: new Date().toISOString(),
    };

    this.entries = [entry, ...this.entries].slice(0, MAX_RETAINED_ERRORS);

    for (const listener of this.listeners) {
      try {
        listener(entry);
      } catch {
        // Listeners de diagnóstico nunca devem derrubar o fluxo de reporte de erro.
      }
    }

    return normalized;
  }

  public getRecentErrors(): readonly ReportedErrorEntry[] {
    return this.entries;
  }

  public subscribe(listener: ErrorListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public clear(): void {
    this.entries = [];
    this.listeners.clear();
  }
}

export const globalErrorReporter = new GlobalErrorReporter();

function getErrorUtils(): ReactNativeErrorUtilsLike | undefined {
  const candidate = (globalThis as { ErrorUtils?: ReactNativeErrorUtilsLike }).ErrorUtils;
  return candidate;
}

export function installGlobalRuntimeErrorHandler(
  reporter: GlobalErrorReporter = globalErrorReporter,
): () => void {
  const errorUtils = getErrorUtils();
  if (!errorUtils?.getGlobalHandler || !errorUtils.setGlobalHandler) {
    return () => undefined;
  }

  const previousHandler = errorUtils.getGlobalHandler();

  const wrappedHandler: GlobalErrorHandler = (error, isFatal) => {
    reporter.reportError(error, 'runtime-global');
    previousHandler(error, isFatal);
  };

  errorUtils.setGlobalHandler(wrappedHandler);

  return () => {
    errorUtils.setGlobalHandler?.(previousHandler);
  };
}
