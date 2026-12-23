import { render, waitFor } from '@testing-library/react-native';

import { AppServicesProvider, createAppServices } from '@/bootstrap';
import { GlobalErrorBoundary } from '@/components';
import { DashboardScreen } from '@/features';
import { ThemeProvider } from '@/theme';

import { createSequentialClock, createTestDatabaseContext } from '../helpers/nodeSqliteTestDriver';

describe('Inicialização do Aplicativo', () => {
  it('renderiza o Dashboard definitivo com emblema SVG e estado inicial real sem dados fictícios', async () => {
    const clock = createSequentialClock('2026-12-21T10:00:00.000Z');
    const ctx = await createTestDatabaseContext({ clock });
    const services = createAppServices(ctx.unitOfWork, clock);

    try {
      const view = await render(
        <GlobalErrorBoundary>
          <ThemeProvider initialPreference="dark">
            <AppServicesProvider services={services}>
              <DashboardScreen
                referenceDate="2026-12-21"
                onOpenCalendar={jest.fn()}
                onOpenStartWorkout={jest.fn()}
                onOpenActiveSession={jest.fn()}
                onOpenSessionDetail={jest.fn()}
                onOpenHistory={jest.fn()}
                onOpenAnalytics={jest.fn()}
                onOpenSettings={jest.fn()}
              />
            </AppServicesProvider>
          </ThemeProvider>
        </GlobalErrorBoundary>,
      );

      await waitFor(() => {
        expect(view.getByRole('header', { name: 'EvoluSet' })).toBeTruthy();
        expect(view.getByText('Seu treino. Sua evolução.')).toBeTruthy();
        expect(view.getByTestId('brand-mark-svg')).toBeTruthy();
        expect(view.getByTestId('dashboard-hero-plate')).toBeTruthy();
        expect(view.getByText('Nada programado')).toBeTruthy();
        expect(view.getByText('0 sessões concluídas')).toBeTruthy();
      });
    } finally {
      await ctx.close();
    }
  });
});
