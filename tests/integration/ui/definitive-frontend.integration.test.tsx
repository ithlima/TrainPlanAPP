import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { AppServicesProvider, createAppServices } from '@/bootstrap';
import { BackupScreen, DashboardScreen, SettingsScreen, WorkoutsHubScreen } from '@/features';
import { ThemeProvider } from '@/theme';

import {
  createSequentialClock,
  createTestDatabaseContext,
} from '../../helpers/nodeSqliteTestDriver';

describe('Frontend definitivo (RNTL + SQLite real)', () => {
  it('exibe próximo treino real no Dashboard, sessão ativa e atalhos do Hub de Treinos', async () => {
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
              sets: [{ setOrder: 1, initialLoad: 12, initialReps: 12, loadUnit: 'kg' }],
            },
          ],
        })
      ).template.template;

      await services.calendarService.addWeeklyWorkout(1, tpl.id); // Segunda-feira (2026-12-21)

      const dashboard = await render(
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
        expect(dashboard.getByText('Treino 1 — Quadríceps')).toBeTruthy();
        expect(dashboard.getByText('Búlgaro')).toBeTruthy();
        expect(dashboard.getByRole('button', { name: 'Iniciar treino' })).toBeTruthy();
      });

      const addFreeSpy = jest.fn();
      const addTemplateSpy = jest.fn();
      const hub = await render(
        <ThemeProvider initialPreference="dark">
          <AppServicesProvider services={services}>
            <WorkoutsHubScreen
              onAddFreeWorkout={addFreeSpy}
              onAddFromTemplate={addTemplateSpy}
              onOpenActiveSession={jest.fn()}
              onCreateTemplate={jest.fn()}
              onOpenTemplatesLibrary={jest.fn()}
              onOpenTemplateDetail={jest.fn()}
              onOpenExercises={jest.fn()}
              onOpenAnalytics={jest.fn()}
            />
          </AppServicesProvider>
        </ThemeProvider>,
      );

      await waitFor(() => {
        expect(hub.getByText('Modelos salvos (1)')).toBeTruthy();
        expect(hub.getByText('Treino 1 — Quadríceps')).toBeTruthy();
      });

      await fireEvent.press(hub.getByRole('button', { name: 'Adicionar novo treino' }));
      await fireEvent.press(hub.getByRole('button', { name: 'Adicionar treino' }));
      expect(addFreeSpy).toHaveBeenCalledTimes(1);
      expect(addTemplateSpy).toHaveBeenCalledTimes(1);
    } finally {
      await ctx.close();
    }
  });

  it('alterna tema em Configurações e executa exportação/validação/importação real no Backup', async () => {
    const clock = createSequentialClock('2026-12-21T10:00:00.000Z');
    const ctx = await createTestDatabaseContext({ clock });
    const services = createAppServices(ctx.unitOfWork, clock);

    try {
      await services.exerciseService.createExercise({
        name: 'Supino reto',
        muscleGroup: 'Peito',
        equipment: 'Barra',
        loadModality: 'EXTERNAL_TOTAL',
      });

      const openBackupSpy = jest.fn();
      const settingsView = await render(
        <ThemeProvider initialPreference="dark">
          <AppServicesProvider services={services}>
            <SettingsScreen
              onOpenExercises={jest.fn()}
              onOpenTemplates={jest.fn()}
              onOpenWeeklySchedule={jest.fn()}
              onOpenAnalytics={jest.fn()}
              onOpenBackup={openBackupSpy}
            />
          </AppServicesProvider>
        </ThemeProvider>,
      );

      await waitFor(() => {
        expect(settingsView.getByText('Tema ativo: Escuro')).toBeTruthy();
        expect(settingsView.getByText('1')).toBeTruthy();
      });

      await fireEvent.press(settingsView.getByRole('button', { name: 'Claro' }));
      await waitFor(() => {
        expect(settingsView.getByText('Tema ativo: Claro')).toBeTruthy();
      });

      await fireEvent.press(settingsView.getByRole('button', { name: 'Backup e restauração' }));
      expect(openBackupSpy).toHaveBeenCalledTimes(1);

      // Tela de Backup conectada ao SQLite real.
      const backupView = await render(
        <ThemeProvider initialPreference="dark">
          <AppServicesProvider services={services}>
            <BackupScreen />
          </AppServicesProvider>
        </ThemeProvider>,
      );

      await fireEvent.press(backupView.getByRole('button', { name: 'Gerar backup JSON' }));
      await waitFor(() => {
        expect(backupView.getByText('Esquema v2')).toBeTruthy();
      });

      // Validação de JSON corrompido.
      await fireEvent.changeText(
        backupView.getByLabelText('Conteúdo JSON do backup'),
        '{ invalido',
      );
      await fireEvent.press(backupView.getByRole('button', { name: 'Validar backup' }));
      await waitFor(() => {
        expect(backupView.getByText('Backup recusado')).toBeTruthy();
      });

      // Validação e mesclagem de backup real exportado.
      const exported = await services.backupService.exportJsonBackup();
      await fireEvent.changeText(
        backupView.getByLabelText('Conteúdo JSON do backup'),
        exported.content,
      );
      await fireEvent.press(backupView.getByRole('button', { name: 'Validar backup' }));
      await waitFor(() => {
        expect(backupView.getByText('Backup válido')).toBeTruthy();
      });

      // Em modo REPLACE o botão fica desabilitado até confirmação explícita.
      await fireEvent.press(backupView.getByRole('button', { name: 'Substituir tudo' }));
      const replaceBtn = backupView.getByRole('button', {
        name: 'Substituir e restaurar backup',
      });
      expect(replaceBtn.props.accessibilityState.disabled).toBe(true);

      await fireEvent.press(
        backupView.getByRole('checkbox', {
          name: 'Confirmar substituição dos dados atuais',
        }),
      );
      expect(
        backupView.getByRole('button', { name: 'Substituir e restaurar backup' }).props
          .accessibilityState.disabled,
      ).toBe(false);

      await fireEvent.press(
        backupView.getByRole('button', { name: 'Substituir e restaurar backup' }),
      );
      await waitFor(() => {
        expect(backupView.getByTestId('backup-import-report')).toBeTruthy();
      });
    } finally {
      await ctx.close();
    }
  });
});
