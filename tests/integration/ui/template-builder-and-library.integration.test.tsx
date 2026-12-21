import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { AppServicesProvider, createAppServices } from '@/bootstrap';
import { TemplateBuilderScreen, TemplateDetailScreen, TemplatesLibraryScreen } from '@/features';

import {
  createSequentialClock,
  createTestDatabaseContext,
} from '../../helpers/nodeSqliteTestDriver';

describe('Fluxo de Criação de Modelos, Biblioteca e Detalhes (RNTL + SQLite real)', () => {
  it('executa as 4 etapas completas com cadastro inline, séries heterogêneas e exibe na biblioteca/detalhe com referências', async () => {
    const clock = createSequentialClock('2026-12-15T10:00:00.000Z');
    const ctx = await createTestDatabaseContext({ clock });
    const services = createAppServices(ctx.unitOfWork, clock);
    let savedTemplateId = '';

    try {
      await services.exerciseService.createExercise({
        name: 'Búlgaro',
        muscleGroup: 'Quadríceps',
        equipment: 'Halteres',
        loadModality: 'EXTERNAL_UNILATERAL',
        defaultLoadUnit: 'kg',
      });

      // 1. Fluxo das 4 etapas no TemplateBuilderScreen.
      const builderView = await render(
        <AppServicesProvider services={services}>
          <TemplateBuilderScreen
            onSaved={(saved) => {
              savedTemplateId = saved.template.id;
            }}
          />
        </AppServicesProvider>,
      );

      // Etapa 1: Título obrigatório.
      await fireEvent.press(builderView.getByRole('button', { name: 'Adicionar exercícios' }));
      expect(
        builderView.getByText('Informe um título para o treino (mín. 2 caracteres).'),
      ).toBeTruthy();

      await fireEvent.changeText(
        builderView.getByLabelText('Título do treino'),
        'Treino 1 — Quadríceps',
      );
      await fireEvent.press(builderView.getByRole('button', { name: 'Adicionar exercícios' }));

      // Etapa 2: Seleciona exercício existente ("Búlgaro").
      await fireEvent.press(builderView.getByRole('button', { name: 'Adicionar exercícios' }));
      await waitFor(() => {
        expect(builderView.getByRole('button', { name: 'Selecionar Búlgaro' })).toBeTruthy();
      });
      await fireEvent.press(builderView.getByRole('button', { name: 'Selecionar Búlgaro' }));

      await waitFor(() => {
        expect(builderView.getByText('Exercício 1 — Búlgaro')).toBeTruthy();
      });

      // Etapa 2: Cadastra exercício inline ("Elevação pélvica") sem perder o Búlgaro.
      await fireEvent.press(builderView.getByRole('button', { name: 'Adicionar exercícios' }));
      await fireEvent.press(builderView.getByRole('button', { name: 'Cadastrar novo exercício' }));
      await fireEvent.changeText(
        builderView.getByLabelText('Nome do exercício'),
        'Elevação pélvica',
      );
      await fireEvent.press(builderView.getByRole('button', { name: 'Glúteos' }));
      await fireEvent.press(builderView.getByRole('button', { name: 'Barra' }));
      await fireEvent.press(builderView.getByRole('button', { name: 'Salvar e adicionar' }));

      await waitFor(() => {
        expect(builderView.getByText('Exercício 2 — Elevação pélvica')).toBeTruthy();
      });

      // Etapa 3: Configurar 2 séries heterogêneas com carga decimal em "Búlgaro".
      await fireEvent.press(
        builderView.getByRole('button', { name: 'Configurar séries de Búlgaro' }),
      );
      await fireEvent.press(builderView.getByRole('button', { name: '+ Adicionar série' }));
      await fireEvent.changeText(builderView.getByLabelText('Repetições Série 1'), '12');
      await fireEvent.changeText(builderView.getByLabelText('Carga Série 1'), '10');
      await fireEvent.press(builderView.getByRole('button', { name: '+ Adicionar série' }));
      await fireEvent.changeText(builderView.getByLabelText('Repetições Série 2'), '10');
      await fireEvent.changeText(builderView.getByLabelText('Carga Série 2'), '12,5');
      await fireEvent.press(builderView.getByRole('button', { name: 'Salvar exercício' }));

      // Etapa 3: Configurar 1 série em "Elevação pélvica".
      await fireEvent.press(
        builderView.getByRole('button', { name: 'Configurar séries de Elevação pélvica' }),
      );
      await fireEvent.press(builderView.getByRole('button', { name: '+ Adicionar série' }));
      await fireEvent.changeText(builderView.getByLabelText('Repetições Série 1'), '12');
      await fireEvent.changeText(builderView.getByLabelText('Carga Série 1'), '40');
      await fireEvent.press(builderView.getByRole('button', { name: 'Salvar exercício' }));

      // Etapa 4: Resumo e salvamento.
      await fireEvent.press(builderView.getByRole('button', { name: 'Revisar resumo' }));
      expect(builderView.getByText('Série 1: 12 repetições / 10 kg')).toBeTruthy();
      expect(builderView.getByText('Série 2: 10 repetições / 12,5 kg')).toBeTruthy();
      expect(builderView.getByText('Série 1: 12 repetições / 40 kg')).toBeTruthy();

      await fireEvent.press(builderView.getByRole('button', { name: 'Salvar treino' }));

      await waitFor(() => {
        expect(savedTemplateId.length).toBeGreaterThan(0);
      });

      // 2. Biblioteca exibe modelo salvo com "Sem execuções registradas".
      const libraryView = await render(
        <AppServicesProvider services={services}>
          <TemplatesLibraryScreen
            onCreateTemplate={jest.fn()}
            onOpenTemplate={jest.fn()}
            onEditTemplate={jest.fn()}
          />
        </AppServicesProvider>,
      );

      await waitFor(() => {
        expect(libraryView.getByText('Treino 1 — Quadríceps')).toBeTruthy();
        expect(libraryView.getByText('Sem execuções registradas')).toBeTruthy();
      });

      // 3. Executa Check-in e confirma exibição separada de prescrição vs último executado nos detalhes.
      const session = await services.workoutPersistenceService.createSessionFromTemplate({
        templateId: savedTemplateId,
        sessionDate: '2026-12-15',
        localStartTime: '08:00:00',
        timezoneOffsetMinutes: -180,
      });
      await services.unitOfWork.repositories.sessionSets.updateExecution(
        session.exercises[0]!.sets[0]!.id,
        { executedLoad: 14, executedReps: 12, completionStatus: 'COMPLETED' },
      );
      await services.workoutPersistenceService.completeSessionCheckIn(session.session.id, {
        pendingStrategy: 'MARK_ALL_COMPLETED',
      });

      const detailView = await render(
        <AppServicesProvider services={services}>
          <TemplateDetailScreen templateId={savedTemplateId} onEdit={jest.fn()} />
        </AppServicesProvider>,
      );

      await waitFor(() => {
        expect(detailView.getByText('Prescrição inicial: 12 reps / 10 kg')).toBeTruthy();
        expect(detailView.getByText('Último executado: 12 reps / 14 kg (15/12/2026)')).toBeTruthy();
      });
    } finally {
      await ctx.close();
    }
  });
});
