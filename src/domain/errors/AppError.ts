export type AppErrorSeverity = 'recoverable' | 'fatal';

export interface AppErrorOptions {
  code: string;
  userMessage: string;
  severity?: AppErrorSeverity;
  cause?: unknown;
  occurredAt?: string;
}

export class AppError extends Error {
  public readonly code: string;
  public readonly userMessage: string;
  public readonly severity: AppErrorSeverity;
  public readonly occurredAt: string;
  public override readonly cause?: unknown;

  constructor(options: AppErrorOptions) {
    super(options.userMessage);
    this.name = 'AppError';
    this.code = options.code;
    this.userMessage = options.userMessage;
    this.severity = options.severity ?? 'recoverable';
    this.occurredAt = options.occurredAt ?? new Date().toISOString();
    this.cause = options.cause;
  }
}

export function isAppError(value: unknown): value is AppError {
  return value instanceof AppError;
}
