export { AppError, isAppError } from './errors/AppError';
export type { AppErrorOptions, AppErrorSeverity } from './errors/AppError';
export { ERROR_MESSAGES, createAppError } from './errors/codes';
export type { AppErrorCode } from './errors/codes';
export { err, ok, unwrapOr } from './result/Result';
export type { Result } from './result/Result';
export * from './entities/types';
export type * from './repositories/contracts';
export * from './backup/types';
