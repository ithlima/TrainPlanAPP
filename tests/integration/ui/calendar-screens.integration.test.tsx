import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { AppServicesProvider, createAppServices } from '@/bootstrap';
import { CalendarScreen, WeeklyScheduleScreen } from '@/features';

import {
  createSequentialClock,
  createTestDatabaseContext,
} from '../../helpers/nodeSqliteTestDriver';

describe('Telas do Calendário e Programação Semanal (RNTL + SQLite real)', () => {
  it('alterna Mensal/Semanal, exibe modelo planejado e histórico do dia, e gerencia programação', async () => {
    const clock = createSequentialClock('2026-12-21T10:00:00.000Z');
    const ctx = await createTestDatabaseContext({ clock });
    const services = createAppServices(ctx.unitOfWork, clock);

    try {
      const ex = await services.exerciseService.createExercise({
        name: 'Búlgaro',
        muscleGroup: 'Quadríceps',
        equipment: 'Halteres',
        loadModality: 'EXTERNAL_UNILATERAL',
      });
      const tpl = (
        await services.templateBuilderService.saveTemplate({
          title: 'Treino 1 — Quadríceps',
          notes: null,
          exercises: [
            {
              exerciseId: ex.id,
              displayOrder: 1,
              notes: null,
              sets: [{ setOrder: 1, initialLoad: 10, initialReps: 12, loadUnit: 'kg' }],
            },
          ],
        })
      ).template.template;

      await services.calendarService.addWeeklyWorkout(1, tpl.id); // Segunda-feira

      const session = await services.workoutSessionService.startSessionFromTemplate({
        templateId: tpl.id,
        sessionDate: '2026-12-21',
      });
      await services.workoutSessionService.saveSetExecution(session.exercises[0]!.sets[0]!.set.id, {
        executedLoad: 14,
        executedReps: 12,
        completionStatus: 'COMPLETED',
      });
      await services.workoutSessionService.completeCheckIn(session.session.id);

      const calView = await render(
        <AppServicesProvider services={services}>
          <CalendarScreen
            initialDate="2026-12-21"
            onOpenWeeklySchedule={jest.fn()}
            onAddFreeWorkout={jest.fn()}
            onAddWorkout={jest.fn()}
            onStartTemplateWorkout={jest.fn()}
            onOpenSession={jest.fn()}
          />
        </AppServicesProvider>,
      );

      await waitFor(() => {
        expect(calView.getByText('Dezembro de 2026')).toBeTruthy();
        expect(calView.getAllByText('Treino 1 — Quadríceps')).toHaveLength(2);
        expect(calView.getByText('Série 1: 14 kg × 12 reps')).toBeTruthy();
        expect(calView.getByRole('button', { name: 'Adicionar novo treino' })).toBeTruthy();
        expect(calView.getByRole('button', { name: 'Adicionar treino' })).toBeTruthy();
      });

      // Alterna para visão Semanal.
      await fireEvent.press(calView.getByRole('button', { name: 'Semanal' }));
      await waitFor(() => {
        expect(calView.getByText('21/12/2026 — 27/12/2026')).toBeTruthy();
      });

      // Marca descanso na quarta-feira na tela de programação semanal.
      const schedView = await render(
        <AppServicesProvider services={services}>
          <WeeklyScheduleScreen />
        </AppServicesProvider>,
      );

      await waitFor(() => {
        expect(schedView.getByText('1. Treino 1 — Quadríceps')).toBeTruthy();
      });

      await fireEvent.press(schedView.getByRole('button', { name: 'Marcar descanso em Quarta' }));
      await waitFor(() => {
        expect(schedView.getByText('Dia de descanso')).toBeTruthy();
      });
    } finally {
      await ctx.close();
    }
  });
});
