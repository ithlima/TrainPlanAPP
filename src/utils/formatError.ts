import { AppError, isAppError } from '@/domain';

const DEFAULT_FALLBACK_MESSAGE = 'Ocorreu um erro inesperado. Tente novamente.';

export function normalizeUnknownError(
  error: unknown,
  fallbackMessage: string = DEFAULT_FALLBACK_MESSAGE,
): AppError {
  if (isAppError(error)) {
    return error;
  }

  if (error instanceof Error) {
    return new AppError({
      code: 'ERR-APP-UNEXPECTED',
      userMessage: error.message.trim().length > 0 ? error.message : fallbackMessage,
      severity: 'recoverable',
      cause: error,
    });
  }

  if (typeof error === 'string' && error.trim().length > 0) {
    return new AppError({
      code: 'ERR-APP-UNEXPECTED',
      userMessage: error.trim(),
      severity: 'recoverable',
      cause: error,
    });
  }

  return new AppError({
    code: 'ERR-APP-UNKNOWN',
    userMessage: fallbackMessage,
    severity: 'recoverable',
    cause: error,
  });
}
