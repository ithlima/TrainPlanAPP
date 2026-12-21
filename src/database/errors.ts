import { createAppError, isAppError } from '@/domain';
import type { AppError } from '@/domain';

import type { SqlBindValue, SqlExecutor, SqlRunResult } from './types';

function extractMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const candidate = (error as { readonly message: unknown }).message;
    if (typeof candidate === 'string') {
      return candidate;
    }
  }
  return typeof error === 'string' ? error : '';
}

/**
 * Converte erros brutos do SQLite em `AppError` tipados do domínio.
 * Mantém o erro original em `cause` para diagnóstico local.
 */
export function mapSqliteError(error: unknown, operation = 'operação SQLite'): AppError {
  if (isAppError(error)) {
    return error;
  }
  const message = extractMessage(error);

  if (/FOREIGN KEY constraint failed/i.test(message)) {
    return createAppError('ERR-INT-FK', operation, error);
  }
  if (/UNIQUE constraint failed/i.test(message)) {
    if (/exercises\.normalized_name/i.test(message)) {
      return createAppError('ERR-DOM-001', undefined, error);
    }
    if (/workout_sessions\.status/i.test(message)) {
      return createAppError('ERR-DOM-003', undefined, error);
    }
    if (/\.id\b|PRIMARY KEY/i.test(message)) {
      return createAppError('ERR-VAL-CONSTRAINT', 'identificador duplicado', error);
    }
    return createAppError('ERR-VAL-CONSTRAINT', 'valor duplicado', error);
  }
  if (/CHECK constraint failed|NOT NULL constraint failed/i.test(message)) {
    return createAppError('ERR-VAL-CONSTRAINT', operation, error);
  }
  return createAppError('ERR-INT-001', operation, error);
}

/** Decora um executor para que toda falha do driver chegue às camadas superiores como `AppError`. */
export function createErrorMappingExecutor(executor: SqlExecutor): SqlExecutor {
  return {
    async exec(sql: string): Promise<void> {
      try {
        await executor.exec(sql);
      } catch (error) {
        throw mapSqliteError(error, 'execução de comando');
      }
    },
    async run(sql: string, params?: readonly SqlBindValue[]): Promise<SqlRunResult> {
      try {
        return await executor.run(sql, params);
      } catch (error) {
        throw mapSqliteError(error, 'gravação');
      }
    },
    async getFirst<TRow>(sql: string, params?: readonly SqlBindValue[]): Promise<TRow | null> {
      try {
        return await executor.getFirst<TRow>(sql, params);
      } catch (error) {
        throw mapSqliteError(error, 'leitura');
      }
    },
    async getAll<TRow>(sql: string, params?: readonly SqlBindValue[]): Promise<TRow[]> {
      try {
        return await executor.getAll<TRow>(sql, params);
      } catch (error) {
        throw mapSqliteError(error, 'leitura');
      }
    },
  };
}
