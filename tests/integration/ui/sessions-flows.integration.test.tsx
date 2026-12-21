import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { AppServicesProvider, createAppServices } from '@/bootstrap';
import { ActiveSessionScreen, SessionDetailScreen, StartWorkoutScreen } from '@/features';

import {
  createSequentialClock,
  createTestDatabaseContext,
} from '../../helpers/nodeSqliteTestDriver';

describe('Telas de Registro, Execução, Conclusão e Recuperação (RNTL + SQLite real)', () => {
  it('executa Fluxo A completo, oferece Salvar como modelo e recupera sessão em andamento', async () => {
    const clock = createSequentialClock('2026-12-21T10:00:00.000Z');
    const ctx = await createTestDatabaseContext({ clock });
    const services = createAppServices(ctx.unitOfWork, clock);
    let startedId = '';
    let completed = false;
    let promotedTemplateId = '';

    try {
      await services.exerciseService.createExercise({
        name: 'Supino reto',
        muscleGroup: 'Peito',
        equipment: 'Barra',
        loadModality: 'EXTERNAL_TOTAL',
        defaultLoadUnit: 'kg',
      });

      const startView = await render(
        <AppServicesProvider services={services}>
          <StartWorkoutScreen
            onSessionStarted={(id) => {
              startedId = id;
            }}
          />
        </AppServicesProvider>,
      );

      await fireEvent.changeText(
        startView.getByLabelText('Título do treino livre (opcional)'),
        'Treino Livre UI',
      );
      await fireEvent.press(startView.getByRole('button', { name: 'Adicionar novo treino' }));

      await waitFor(() => {
        expect(startedId.length).toBeGreaterThan(0);
      });

      // Verifica recuperação na tela inicial de registro.
      const recoveryView = await render(
        <AppServicesProvider services={services}>
          <StartWorkoutScreen onSessionStarted={jest.fn()} onResumeSession={jest.fn()} />
        </AppServicesProvider>,
      );
      await waitFor(() => {
        expect(recoveryView.getByText('Treino em andamento')).toBeTruthy();
        expect(recoveryView.getByRole('button', { name: 'Retomar treino' })).toBeTruthy();
      });

      // Executa série e conclui Check-in.
      const activeView = await render(
        <AppServicesProvider services={services}>
          <ActiveSessionScreen
            sessionId={startedId}
            onCompleted={() => {
              completed = true;
            }}
          />
        </AppServicesProvider>,
      );

      await waitFor(() => {
        expect(activeView.getByRole('button', { name: '+ Adicionar exercício' })).toBeTruthy();
      });

      await fireEvent.press(activeView.getByRole('button', { name: '+ Adicionar exercício' }));
      await waitFor(() => {
        expect(activeView.getByRole('button', { name: 'Selecionar Supino reto' })).toBeTruthy();
      });
      await fireEvent.press(activeView.getByRole('button', { name: 'Selecionar Supino reto' }));

      await waitFor(() => {
        expect(
          activeView.getByRole('button', { name: 'Adicionar série em Supino reto' }),
        ).toBeTruthy();
      });
      await fireEvent.press(
        activeView.getByRole('button', { name: 'Adicionar série em Supino reto' }),
      );

      await waitFor(() => {
        expect(activeView.getByLabelText('Carga Série 1 de Supino reto')).toBeTruthy();
      });
      await fireEvent.changeText(activeView.getByLabelText('Carga Série 1 de Supino reto'), '22,5');
      await fireEvent.changeText(
        activeView.getByLabelText('Repetições Série 1 de Supino reto'),
        '12',
      );
      await fireEvent.press(
        activeView.getByRole('button', { name: 'Concluir Série 1 de Supino reto' }),
      );

      await waitFor(() => {
        expect(
          activeView.getByRole('button', { name: 'Desmarcar Série 1 de Supino reto' }),
        ).toBeTruthy();
      });

      await fireEvent.press(activeView.getByRole('button', { name: 'Concluir treino / Check-in' }));
      await waitFor(() => {
        expect(completed).toBe(true);
      });

      // Detalhe oferece "Salvar como modelo".
      const detailView = await render(
        <AppServicesProvider services={services}>
          <SessionDetailScreen
            sessionId={startedId}
            onTemplateCreated={(id) => {
              promotedTemplateId = id;
            }}
          />
        </AppServicesProvider>,
      );

      await waitFor(() => {
        expect(detailView.getByText('Executado: 22,5 kg / 12 reps')).toBeTruthy();
      });

      await fireEvent.press(detailView.getByRole('button', { name: 'Salvar como modelo' }));
      await waitFor(() => {
        expect(promotedTemplateId.length).toBeGreaterThan(0);
      });
    } finally {
      await ctx.close();
    }
  });

  it('executa Fluxo B exibindo Inicial e Último separados', async () => {
    const clock = createSequentialClock('2026-12-21T10:00:00.000Z');
    const ctx = await createTestDatabaseContext({ clock });
    const services = createAppServices(ctx.unitOfWork, clock);

    try {
      const supino = await services.exerciseService.createExercise({
        name: 'Supino reto',
        muscleGroup: 'Peito',
        equipment: 'Barra',
        loadModality: 'EXTERNAL_TOTAL',
        defaultLoadUnit: 'kg',
      });
      const tpl = await services.templateBuilderService.saveTemplate({
        title: 'Peito Base',
        notes: null,
        exercises: [
          {
            exerciseId: supino.id,
            displayOrder: 1,
            notes: null,
            sets: [{ setOrder: 1, initialLoad: 20, initialReps: 12, loadUnit: 'kg' }],
          },
        ],
      });

      // Conclui uma sessão com 22,5 kg para criar referência.
      const firstSession = await services.workoutSessionService.startSessionFromTemplate({
        templateId: tpl.template.template.id,
        sessionDate: '2026-12-19',
      });
      await services.workoutSessionService.saveSetExecution(
        firstSession.exercises[0]!.sets[0]!.set.id,
        {
          executedLoad: 22.5,
          executedReps: 12,
          completionStatus: 'COMPLETED',
        },
      );
      await services.workoutSessionService.completeCheckIn(firstSession.session.id);

      // Inicia segunda sessão e confere exibição separada.
      const secondSession = await services.workoutSessionService.startSessionFromTemplate({
        templateId: tpl.template.template.id,
        sessionDate: '2026-12-21',
      });

      const activeView = await render(
        <AppServicesProvider services={services}>
          <ActiveSessionScreen sessionId={secondSession.session.id} onCompleted={jest.fn()} />
        </AppServicesProvider>,
      );

      await waitFor(() => {
        expect(activeView.getByText('Inicial: 20 kg / 12 reps')).toBeTruthy();
        expect(activeView.getByText('Último: 22,5 kg / 12 reps')).toBeTruthy();
      });
    } finally {
      await ctx.close();
    }
  });
});
