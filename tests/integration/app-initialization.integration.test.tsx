import { render } from '@testing-library/react-native';

import IndexRoute from '@/app/index';
import { GlobalErrorBoundary } from '@/components';

describe('Inicialização do Aplicativo', () => {
  it('renderiza a tela inicial mínima com emblema SVG e indicadores de base verificada', async () => {
    const view = await render(
      <GlobalErrorBoundary>
        <IndexRoute />
      </GlobalErrorBoundary>,
    );

    expect(view.getByRole('header', { name: 'AcadMarjor' })).toBeTruthy();
    expect(view.getByText('Diário pessoal de musculação')).toBeTruthy();
    expect(view.getByText('Modo 100% Offline')).toBeTruthy();
    expect(view.getByText('TypeScript Strict')).toBeTruthy();
    expect(view.getByText('Harness Engineering Ativo')).toBeTruthy();
    expect(view.getByTestId('brand-mark-svg')).toBeTruthy();
  });
});
