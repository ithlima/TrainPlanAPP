import { GlobalErrorReporter, installGlobalRuntimeErrorHandler } from '@/services';

describe('GlobalErrorReporter', () => {
  it('registra erros, mantém limite circular de 50 e notifica listeners com segurança', () => {
    const reporter = new GlobalErrorReporter();
    const receivedCodes: string[] = [];

    const unsubscribe = reporter.subscribe((entry) => {
      receivedCodes.push(entry.error.code);
    });
    reporter.subscribe(() => {
      throw new Error('Listener defeituoso não pode interromper o fluxo');
    });

    for (let i = 0; i < 55; i += 1) {
      reporter.reportError(new Error(`Erro ${i}`), 'manual');
    }

    expect(reporter.getRecentErrors()).toHaveLength(50);
    expect(reporter.getRecentErrors()[0]?.error.userMessage).toBe('Erro 54');
    expect(receivedCodes).toHaveLength(55);

    unsubscribe();
    reporter.reportError('Depois do unsubscribe', 'manual');
    expect(receivedCodes).toHaveLength(55);
  });

  it('instala, encadeia e remove handler global ErrorUtils quando disponível', () => {
    const reporter = new GlobalErrorReporter();
    const previousHandler = jest.fn();
    let currentHandler: (error: unknown, isFatal?: boolean) => void = previousHandler;

    const fakeGlobal = globalThis as {
      ErrorUtils?: {
        getGlobalHandler: () => (error: unknown, isFatal?: boolean) => void;
        setGlobalHandler: (handler: (error: unknown, isFatal?: boolean) => void) => void;
      };
    };
    const originalErrorUtils = fakeGlobal.ErrorUtils;

    fakeGlobal.ErrorUtils = {
      getGlobalHandler: () => currentHandler,
      setGlobalHandler: (handler) => {
        currentHandler = handler;
      },
    };

    try {
      const uninstall = installGlobalRuntimeErrorHandler(reporter);
      const runtimeError = new Error('Erro fatal simulado');

      currentHandler(runtimeError, true);

      expect(reporter.getRecentErrors()).toHaveLength(1);
      expect(reporter.getRecentErrors()[0]?.source).toBe('runtime-global');
      expect(previousHandler).toHaveBeenCalledWith(runtimeError, true);

      uninstall();
      expect(currentHandler).toBe(previousHandler);
    } finally {
      fakeGlobal.ErrorUtils = originalErrorUtils;
    }
  });
});
