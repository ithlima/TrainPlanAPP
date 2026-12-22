import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { AppServicesProvider, createAppServices } from '@/bootstrap';
import { AnalyticsOverviewScreen, ExerciseAnalyticsScreen } from '@/features';

import {
  createSequentialClock,
  createTestDatabaseContext,
} from '../../helpers/nodeSqliteTestDriver';

describe('Telas de Análise de Desempenho (RNTL + SQLite real)', () => {
  it('renderiza índice, página individual com gráficos SVG, filtros, configuração e ignorar sugestão', async () => {
    const clock = createSequentialClock('2026-12-21T10:00:00.000Z');
    const ctx = await createTestDatabaseContext({ clock });
    const services = createAppServices(ctx.unitOfWork, clock);

    try {
      const ex = await services.exerciseService.createExercise({
        name: 'Cadeira extensora',
        muscleGroup: 'Quadríceps',
        equipment: 'Máquina',
        loadModality: 'EXTERNAL_TOTAL',
        defaultLoadUnit: 'kg',
      });

      const sessionDates = ['2026-10-01', '2026-12-05', '2026-12-12', '2026-12-19'];
      for (const date of sessionDates) {
        const s = await services.workoutSessionService.startFreeSession({
          title: 'Treino Quadríceps',
          sessionDate: date,
        });
        const se = await services.workoutSessionService.addExerciseToSession(s.session.id, ex.id);
        const set1 = await services.workoutSessionService.addExtraSet(se.id, 'kg');
        await services.workoutSessionService.saveSetExecution(set1.id, {
          executedLoad: date === '2026-10-01' ? 20 : 25,
          executedReps: 12,
          completionStatus: 'COMPLETED',
        });
        await services.workoutSessionService.completeCheckIn(s.session.id);
      }

      const openSpy = jest.fn();
      const overview = await render(
        <AppServicesProvider services={services}>
          <AnalyticsOverviewScreen onOpenExercise={openSpy} />
        </AppServicesProvider>,
      );

      await waitFor(() => {
        expect(overview.getByText('Cadeira extensora')).toBeTruthy();
        expect(overview.getByText('4 sessão(ões)')).toBeTruthy();
      });

      await fireEvent.press(
        overview.getByRole('button', { name: 'Ver análise de Cadeira extensora' }),
      );
      expect(openSpy).toHaveBeenCalledWith(ex.id);

      const detail = await render(
        <AppServicesProvider services={services}>
          <ExerciseAnalyticsScreen exerciseId={ex.id} referenceDate="2026-12-21" />
        </AppServicesProvider>,
      );

      await waitFor(() => {
        expect(detail.getByText('Cadeira extensora')).toBeTruthy();
        expect(detail.getByTestId('chart-load-evolution-svg')).toBeTruthy();
        expect(detail.getByTestId('chart-reps-evolution-svg')).toBeTruthy();
        expect(detail.getByTestId('chart-volume-evolution-svg')).toBeTruthy();
        expect(detail.getByTestId('progression-status').props.children).toBe('Aumentar');
        expect(detail.getByText('Histórico de sessões concluídas (4)')).toBeTruthy();
      });

      // Filtra por 30 dias (exclui sessão de 2026-10-01).
      await fireEvent.press(detail.getByRole('button', { name: '30 dias' }));
      await waitFor(() => {
        expect(detail.getByText('Histórico de sessões concluídas (3)')).toBeTruthy();
      });

      // Ignora sugestão atual.
      await fireEvent.press(detail.getByRole('button', { name: 'Ignorar sugestão' }));
      await waitFor(() => {
        expect(detail.getByRole('button', { name: 'Mostrar sugestão' })).toBeTruthy();
      });

      // Restaura sugestão e configura nova faixa alvo (10-15).
      await fireEvent.press(detail.getByRole('button', { name: 'Mostrar sugestão' }));
      await waitFor(() => {
        expect(detail.getByRole('button', { name: 'Configurar faixa alvo' })).toBeTruthy();
      });

      await fireEvent.press(detail.getByRole('button', { name: 'Configurar faixa alvo' }));
      await fireEvent.changeText(detail.getByLabelText('Repetições mínimas da faixa alvo'), '10');
      await fireEvent.changeText(detail.getByLabelText('Repetições máximas da faixa alvo'), '15');
      await fireEvent.press(detail.getByRole('button', { name: 'Salvar configuração' }));

      await waitFor(() => {
        expect(detail.getByTestId('progression-status').props.children).toBe('Manter');
      });
    } finally {
      await ctx.close();
    }
  });
});
