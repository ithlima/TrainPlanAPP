import { render, waitFor } from '@testing-library/react-native';

import { AppServicesProvider, createAppServices } from '@/bootstrap';
import {
  BackupScreen,
  DashboardScreen,
  ExerciseAnalyticsScreen,
  SessionDetailScreen,
  SettingsScreen,
  TemplateDetailScreen,
  TemplatesLibraryScreen,
} from '@/features';
import { ThemeProvider } from '@/theme';

import {
  createSequentialClock,
  createTestDatabaseContext,
} from '../../helpers/nodeSqliteTestDriver';

describe('Auditoria Final v1.0.0 — 10 Cenários Críticos dos Modelos e Integração Total', () => {
  it('executa os 10 cenários críticos de modelos, referências, imutabilidade, recálculo cronológico e promoção livre', async () => {
    const clock = createSequentialClock('2026-12-01T10:00:00.000Z');
    const ctx = await createTestDatabaseContext({ clock });
    const services = createAppServices(ctx.unitOfWork, clock);

    try {
      // Cadastro dos 3 exercícios reais
      const bulgaro = await services.exerciseService.createExercise({
        name: 'Búlgaro',
        muscleGroup: 'Quadríceps',
        equipment: 'Halteres',
        loadModality: 'EXTERNAL_UNILATERAL',
        defaultLoadUnit: 'kg',
      });
      const elevacao = await services.exerciseService.createExercise({
        name: 'Elevação pélvica',
        muscleGroup: 'Glúteos',
        equipment: 'Barra',
        loadModality: 'EXTERNAL_TOTAL',
        defaultLoadUnit: 'kg',
      });
      const extensora = await services.exerciseService.createExercise({
        name: 'Cadeira extensora',
        muscleGroup: 'Quadríceps',
        equipment: 'Máquina',
        loadModality: 'EXTERNAL_TOTAL',
        defaultLoadUnit: 'kg',
      });

      // Cenário 1: Criar modelo com 3 exercícios e séries personalizadas
      const created = await services.templateBuilderService.saveTemplate({
        title: 'Treino Auditoria — Membros Inferiores',
        notes: 'Ficha criada para auditoria final 1.0.0',
        exercises: [
          {
            exerciseId: bulgaro.id,
            displayOrder: 1,
            notes: null,
            sets: [
              { setOrder: 1, initialLoad: 10, initialReps: 12, loadUnit: 'kg' },
              { setOrder: 2, initialLoad: 10, initialReps: 10, loadUnit: 'kg' },
            ],
          },
          {
            exerciseId: elevacao.id,
            displayOrder: 2,
            notes: null,
            sets: [
              { setOrder: 1, initialLoad: 40, initialReps: 12, loadUnit: 'kg' },
              { setOrder: 2, initialLoad: 40, initialReps: 10, loadUnit: 'kg' },
            ],
          },
          {
            exerciseId: extensora.id,
            displayOrder: 3,
            notes: null,
            sets: [
              { setOrder: 1, initialLoad: 25, initialReps: 15, loadUnit: 'kg' },
              { setOrder: 2, initialLoad: 25, initialReps: 12, loadUnit: 'kg' },
              { setOrder: 3, initialLoad: 25, initialReps: 12, loadUnit: 'kg' },
            ],
          },
        ],
      });
      const templateId = created.template.template.id;
      const initialDetails = await services.templateLibraryService.getTemplateDetails(templateId);
      expect(initialDetails?.exercises).toHaveLength(3);
      expect(initialDetails?.exercises[0]?.sets[0]?.latestReference).toBeNull();

      // Cenário 2: Selecionar modelo e iniciar sessão (2026-12-10)
      const session1 = await services.workoutSessionService.startSessionFromTemplate({
        templateId,
        sessionDate: '2026-12-10',
      });
      const s1BulgaroSet1 = session1.exercises[0]!.sets[0]!.set;
      const s1ElevacaoSet2 = session1.exercises[1]!.sets[1]!.set;
      const s1ExtensoraSet3 = session1.exercises[2]!.sets[2]!.set;

      // Cenário 3: Aumentar a carga de uma série (10 -> 12.5 kg)
      await services.workoutSessionService.saveSetExecution(s1BulgaroSet1.id, {
        executedLoad: 12.5,
        executedReps: 12,
        completionStatus: 'COMPLETED',
      });
      // Cenário 4: Diminuir a carga de outra série (40 -> 35 kg)
      await services.workoutSessionService.saveSetExecution(s1ElevacaoSet2.id, {
        executedLoad: 35,
        executedReps: 10,
        completionStatus: 'COMPLETED',
      });
      // Cenário 5: Alterar repetições de uma terceira série (12 -> 15 reps)
      await services.workoutSessionService.saveSetExecution(s1ExtensoraSet3.id, {
        executedLoad: 25,
        executedReps: 15,
        completionStatus: 'COMPLETED',
      });

      // Cenário 6: Concluir a sessão via Check-in atômico
      const checkIn1 = await services.workoutSessionService.completeCheckIn(session1.session.id, {
        pendingStrategy: 'MARK_ALL_COMPLETED',
      });
      expect(checkIn1.session.status).toBe('COMPLETED');

      // Cenário 7: Abrir o modelo novamente — referências atualizadas, prescrição inicial preservada
      const afterCheckIn1 = await services.templateLibraryService.getTemplateDetails(templateId);
      expect(afterCheckIn1?.exercises[0]?.sets[0]?.set.initialLoad).toBe(10);
      expect(afterCheckIn1?.exercises[0]?.sets[0]?.latestReference?.latestLoad).toBe(12.5);
      expect(afterCheckIn1?.exercises[1]?.sets[1]?.set.initialLoad).toBe(40);
      expect(afterCheckIn1?.exercises[1]?.sets[1]?.latestReference?.latestLoad).toBe(35);
      expect(afterCheckIn1?.exercises[2]?.sets[2]?.set.initialReps).toBe(12);
      expect(afterCheckIn1?.exercises[2]?.sets[2]?.latestReference?.latestReps).toBe(15);

      const tplView = await render(
        <ThemeProvider initialPreference="light">
          <AppServicesProvider services={services}>
            <TemplateDetailScreen
              templateId={templateId}
              onEdit={jest.fn()}
              onDuplicated={jest.fn()}
              onBack={jest.fn()}
            />
          </AppServicesProvider>
        </ThemeProvider>,
      );
      await waitFor(() => {
        expect(tplView.getByText('Treino Auditoria — Membros Inferiores')).toBeTruthy();
        expect(tplView.getByText(/12,5 kg/)).toBeTruthy();
      });

      // Executa uma segunda sessão (2026-12-17) com novas cargas + altera modelo estruturalmente
      const session2 = await services.workoutSessionService.startSessionFromTemplate({
        templateId,
        sessionDate: '2026-12-17',
      });
      // Verifica pré-preenchimento automático com as últimas referências da sessão 1
      expect(session2.exercises[0]?.sets[0]?.set.plannedLoad).toBe(12.5);
      expect(session2.exercises[1]?.sets[1]?.set.plannedLoad).toBe(35);
      expect(session2.exercises[2]?.sets[2]?.set.plannedReps).toBe(15);

      await services.workoutSessionService.saveSetExecution(
        session2.exercises[0]!.sets[0]!.set.id,
        {
          executedLoad: 15,
          executedReps: 12,
          completionStatus: 'COMPLETED',
        },
      );
      await services.workoutSessionService.completeCheckIn(session2.session.id, {
        pendingStrategy: 'MARK_ALL_COMPLETED',
      });

      // Cenário 8: Abrir sessão antiga (session1) — histórico permanece exatamente como registrado
      const oldSessionRead = await services.workoutSessionService.getSessionView(
        session1.session.id,
      );
      expect(oldSessionRead?.exercises[0]?.sets[0]?.set.executedLoad).toBe(12.5);
      expect(oldSessionRead?.exercises[1]?.sets[1]?.set.executedLoad).toBe(35);
      expect(oldSessionRead?.exercises[2]?.sets[2]?.set.executedReps).toBe(15);

      const oldSessionUi = await render(
        <ThemeProvider initialPreference="dark">
          <AppServicesProvider services={services}>
            <SessionDetailScreen sessionId={session1.session.id} onBack={jest.fn()} />
          </AppServicesProvider>
        </ThemeProvider>,
      );
      await waitFor(() => {
        expect(oldSessionUi.getByText('Treino Auditoria — Membros Inferiores')).toBeTruthy();
      });

      // Cenário 9: Editar sessão antiga (2026-12-10) NÃO deve sobrescrever referência da sessão mais recente (2026-12-17)
      await services.workoutSessionService.rectifyCompletedSession(
        session1.session.id,
        {
          sets: [
            {
              setId: s1BulgaroSet1.id,
              update: { executedLoad: 99, executedReps: 8 },
            },
          ],
        },
        { confirmHistoricalRectification: true },
      );
      const afterOldEdit = await services.templateLibraryService.getTemplateDetails(templateId);
      // Continua 15 kg (vindo de 2026-12-17), pois é cronologicamente mais recente que 2026-12-10!
      expect(afterOldEdit?.exercises[0]?.sets[0]?.latestReference?.latestLoad).toBe(15);
      expect(afterOldEdit?.exercises[0]?.sets[0]?.latestReference?.executionDate).toBe(
        '2026-12-17',
      );

      // Mas se retificarmos a sessão cronologicamente mais recente (2026-12-17), a referência recalcula para 17.5 kg
      await services.workoutSessionService.rectifyCompletedSession(
        session2.session.id,
        {
          sets: [
            {
              setId: session2.exercises[0]!.sets[0]!.set.id,
              update: { executedLoad: 17.5, executedReps: 12 },
            },
          ],
        },
        { confirmHistoricalRectification: true },
      );
      const afterNewestEdit = await services.templateLibraryService.getTemplateDetails(templateId);
      expect(afterNewestEdit?.exercises[0]?.sets[0]?.latestReference?.latestLoad).toBe(17.5);

      // Cenário 10: Criar treino totalmente novo (livre) e salvá-lo como modelo
      const freeSession = await services.workoutSessionService.startFreeSession({
        title: 'Treino Livre Extra',
        sessionDate: '2026-12-19',
      });
      const freeEx = await services.workoutSessionService.addExerciseToSession(
        freeSession.session.id,
        extensora.id,
      );
      const freeSet = await services.workoutSessionService.addExtraSet(freeEx.id, 'kg');
      await services.workoutSessionService.saveSetExecution(freeSet.id, {
        executedLoad: 30,
        executedReps: 14,
        completionStatus: 'COMPLETED',
      });
      await services.workoutSessionService.completeCheckIn(freeSession.session.id);

      const promoted = await services.workoutSessionService.saveFreeSessionAsTemplate(
        freeSession.session.id,
        'Modelo Promovido — Extensora',
      );
      expect(promoted.template.status).toBe('ACTIVE');
      expect(promoted.exercises[0]?.sets[0]?.set.initialLoad).toBe(30);
      expect(promoted.exercises[0]?.sets[0]?.set.initialReps).toBe(14);

      // Sessão livre original permanece intacta e não foi duplicada
      const allCompleted = await services.sessionReadModelService.listHistory({
        statuses: ['COMPLETED'],
      });
      expect(allCompleted).toHaveLength(3);
      expect(allCompleted.filter((item) => item.session.creationType === 'FREE')).toHaveLength(1);

      const libUi = await render(
        <ThemeProvider initialPreference="light">
          <AppServicesProvider services={services}>
            <TemplatesLibraryScreen
              onCreateTemplate={jest.fn()}
              onOpenTemplate={jest.fn()}
              onEditTemplate={jest.fn()}
              onBack={jest.fn()}
            />
          </AppServicesProvider>
        </ThemeProvider>,
      );
      await waitFor(() => {
        expect(libUi.getByText('Modelo Promovido — Extensora')).toBeTruthy();
      });

      // Auditoria de integridade SQLite + Backup/Restauração + Tema Claro nas telas integradas
      await ctx.unitOfWork.repositories.maintenance.assertQuickCheck();
      await ctx.unitOfWork.repositories.maintenance.assertForeignKeys();

      const exported = await services.backupService.exportJsonBackup();
      expect(exported.envelope.schemaVersion).toBe(2);
      const restoreReport = await services.backupService.importJsonBackup(exported.content, {
        mode: 'REPLACE',
        confirmDestructiveReplace: true,
      });
      expect(restoreReport.totalInserted).toBeGreaterThan(0);

      // Verificação de renderização em Tema Claro para Dashboard, Analytics, Settings e Backup
      const dashLight = await render(
        <ThemeProvider initialPreference="light">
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
        </ThemeProvider>,
      );
      await waitFor(() => {
        expect(dashLight.getByText('3 sessões concluídas')).toBeTruthy();
      });

      const analyticsLight = await render(
        <ThemeProvider initialPreference="light">
          <AppServicesProvider services={services}>
            <ExerciseAnalyticsScreen exerciseId={extensora.id} referenceDate="2026-12-21" />
          </AppServicesProvider>
        </ThemeProvider>,
      );
      await waitFor(() => {
        expect(analyticsLight.getByText('Cadeira extensora')).toBeTruthy();
        expect(analyticsLight.getByTestId('chart-load-evolution-svg')).toBeTruthy();
      });

      const settingsLight = await render(
        <ThemeProvider initialPreference="light">
          <AppServicesProvider services={services}>
            <SettingsScreen
              onOpenExercises={jest.fn()}
              onOpenTemplates={jest.fn()}
              onOpenWeeklySchedule={jest.fn()}
              onOpenAnalytics={jest.fn()}
              onOpenBackup={jest.fn()}
            />
          </AppServicesProvider>
        </ThemeProvider>,
      );
      await waitFor(() => {
        expect(settingsLight.getByText('1.0.0')).toBeTruthy();
        expect(settingsLight.getByText('Tema ativo: Claro')).toBeTruthy();
      });

      const backupLight = await render(
        <ThemeProvider initialPreference="light">
          <AppServicesProvider services={services}>
            <BackupScreen />
          </AppServicesProvider>
        </ThemeProvider>,
      );
      expect(backupLight.getByTestId('backup-export-card')).toBeTruthy();
    } finally {
      await ctx.close();
    }
  });
});
