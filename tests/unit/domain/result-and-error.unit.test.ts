import { AppError, err, isAppError, ok, unwrapOr } from '@/domain';
import { normalizeUnknownError } from '@/utils';

describe('Result e AppError (domínio e utilitários)', () => {
  it('manipula resultados ok e err com segurança de tipo', () => {
    const success = ok(42);
    const failure = err(
      new AppError({
        code: 'ERR-TEST-001',
        userMessage: 'Falha simulada',
      }),
    );

    expect(success.ok).toBe(true);
    expect(unwrapOr(success, 0)).toBe(42);

    expect(failure.ok).toBe(false);
    expect(unwrapOr(failure, 0)).toBe(0);
    if (!failure.ok) {
      expect(isAppError(failure.error)).toBe(true);
      expect(failure.error.code).toBe('ERR-TEST-001');
    }
  });

  it('normaliza AppError, Error, string e valores desconhecidos sem usar any', () => {
    const domainError = new AppError({
      code: 'ERR-DOM-001',
      userMessage: 'Duplicidade detectada',
      severity: 'recoverable',
    });

    expect(normalizeUnknownError(domainError)).toBe(domainError);

    const jsError = normalizeUnknownError(new Error('Falha inesperada de runtime'));
    expect(jsError.code).toBe('ERR-APP-UNEXPECTED');
    expect(jsError.userMessage).toBe('Falha inesperada de runtime');

    const strError = normalizeUnknownError('Mensagem textual');
    expect(strError.userMessage).toBe('Mensagem textual');

    const unknownError = normalizeUnknownError({ reason: 500 });
    expect(unknownError.code).toBe('ERR-APP-UNKNOWN');
    expect(unknownError.userMessage).toBe('Ocorreu um erro inesperado. Tente novamente.');
  });
});
