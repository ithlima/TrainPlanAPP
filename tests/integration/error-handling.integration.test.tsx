import { fireEvent, render } from '@testing-library/react-native';
import { Text } from 'react-native';

import { GlobalErrorBoundary, RouteErrorBoundary } from '@/components';
import { globalErrorReporter } from '@/services';

function UnstableComponent({ shouldFail }: { readonly shouldFail: () => boolean }) {
  if (shouldFail()) {
    throw new Error('Falha controlada de renderização');
  }
  return <Text>Conteúdo recuperado</Text>;
}

describe('Tratamento Global de Erros', () => {
  it('captura exceções de renderização, reporta ao GlobalErrorReporter e permite retry', async () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    let shouldThrow = true;

    try {
      const view = await render(
        <GlobalErrorBoundary
          onReset={() => {
            shouldThrow = false;
          }}
        >
          <UnstableComponent shouldFail={() => shouldThrow} />
        </GlobalErrorBoundary>,
      );

      expect(view.getByRole('alert')).toBeTruthy();
      expect(view.getByText('Falha controlada de renderização')).toBeTruthy();
      expect(globalErrorReporter.getRecentErrors()).toHaveLength(1);
      expect(globalErrorReporter.getRecentErrors()[0]?.source).toBe('render-boundary');

      await fireEvent.press(view.getByRole('button', { name: 'Tentar novamente' }));
      expect(view.getByText('Conteúdo recuperado')).toBeTruthy();
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it('exibe fallback acessível e aciona retry no RouteErrorBoundary do Expo Router', async () => {
    const retry = jest.fn().mockResolvedValue(undefined);
    const view = await render(
      <RouteErrorBoundary error={new Error('Erro de rota simulado')} retry={retry} />,
    );

    expect(view.getByRole('alert')).toBeTruthy();
    expect(view.getByText('Não foi possível carregar esta tela')).toBeTruthy();
    expect(view.getByText('Erro de rota simulado')).toBeTruthy();

    await fireEvent.press(view.getByRole('button', { name: 'Tentar novamente' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
