import { createAppServices } from '@/bootstrap';

import {
  createSequentialClock,
  createTestDatabaseContext,
} from '../../helpers/nodeSqliteTestDriver';

describe('PerformanceAnalysisService (SQLite real)', () => {
  it('exclui valores planejados e sessões IN_PROGRESS/INTERRUPTED, integra múltiplos modelos e recalcula após retificação', async () => {
    const clock = createSequentialClock('2026-12-01T10:00:00.000Z');
    const ctx = await createTestDatabaseContext({ clock });
    const services = createAppServices(ctx.unitOfWork, clock);

    try {
      const bench = await services.exerciseService.createExercise({
        name: 'Supino reto',
        muscleGroup: 'Peito',
        equipment: 'Barra',
        loadModality: 'EXTERNAL_TOTAL',
        defaultLoadUnit: 'kg',
      });

      const tplA = (
        await services.templateBuilderService.saveTemplate({
          title: 'Treino A — Peito',
          notes: null,
          exercises: [
            {
              exerciseId: bench.id,
              displayOrder: 1,
              notes: null,
              sets: [{ setOrder: 1, initialLoad: 100, initialReps: 15, loadUnit: 'kg' }],
            },
          ],
        })
      ).template.template;

      const tplB = (
        await services.templateBuilderService.saveTemplate({
          title: 'Treino B — Superior',
          notes: null,
          exercises: [
            {
              exerciseId: bench.id,
              displayOrder: 1,
              notes: null,
              sets: [{ setOrder: 1, initialLoad: 80, initialReps: 12, loadUnit: 'kg' }],
            },
          ],
        })
      ).template.template;

      // Sessão 1 (Modelo A) — 50kg x 12 (menor que planejado 100x15!)
      const s1 = await services.workoutSessionService.startSessionFromTemplate({
        templateId: tplA.id,
        sessionDate: '2026-12-01',
      });
      await services.workoutSessionService.saveSetExecution(s1.exercises[0]!.sets[0]!.set.id, {
        executedLoad: 50,
        executedReps: 12,
        completionStatus: 'COMPLETED',
      });
      await services.workoutSessionService.completeCheckIn(s1.session.id);

      // Sessão 2 (Modelo B) — 50kg x 11
      const s2 = await services.workoutSessionService.startSessionFromTemplate({
        templateId: tplB.id,
        sessionDate: '2026-12-08',
      });
      await services.workoutSessionService.saveSetExecution(s2.exercises[0]!.sets[0]!.set.id, {
        executedLoad: 50,
        executedReps: 11,
        completionStatus: 'COMPLETED',
      });
      await services.workoutSessionService.completeCheckIn(s2.session.id);

      // Sessão 3 (Livre) — 50kg x 12
      const s3 = await services.workoutSessionService.startFreeSession({
        title: 'Treino Livre',
        sessionDate: '2026-12-15',
      });
      const s3Ex = await services.workoutSessionService.addExerciseToSession(
        s3.session.id,
        bench.id,
      );
      const s3Set = await services.workoutSessionService.addExtraSet(s3Ex.id, 'kg');
      await services.workoutSessionService.saveSetExecution(s3Set.id, {
        executedLoad: 50,
        executedReps: 12,
        completionStatus: 'COMPLETED',
      });
      await services.workoutSessionService.completeCheckIn(s3.session.id);

      // Sessão 4 (INTERRUPTED) — carga absurda 200kg não pode entrar em gráficos/PRs!
      const s4 = await services.workoutSessionService.startSessionFromTemplate({
        templateId: tplA.id,
        sessionDate: '2026-12-18',
      });
      await services.workoutSessionService.saveSetExecution(s4.exercises[0]!.sets[0]!.set.id, {
        executedLoad: 200,
        executedReps: 12,
        completionStatus: 'COMPLETED',
      });
      await services.workoutSessionService.interruptSession(s4.session.id);

      // Sessão 5 (IN_PROGRESS) — carga 300kg não pode entrar!
      const s5 = await services.workoutSessionService.startFreeSession({
        title: 'Em andamento',
        sessionDate: '2026-12-20',
      });
      const s5Ex = await services.workoutSessionService.addExerciseToSession(
        s5.session.id,
        bench.id,
      );
      const s5Set = await services.workoutSessionService.addExtraSet(s5Ex.id, 'kg');
      await services.workoutSessionService.saveSetExecution(s5Set.id, {
        executedLoad: 300,
        executedReps: 12,
        completionStatus: 'COMPLETED',
      });

      // Análise global: 3 sessões concluídas (A + B + Livre), melhor carga = 50 kg, status MAINTAIN.
      const before = await services.performanceAnalysisService.getExerciseAnalysis(bench.id, {
        referenceDate: '2026-12-21',
      });
      expect(before.totalCompletedSessionsAllTime).toBe(3);
      expect(before.personalRecords.bestLoad?.value).toBe(50);
      expect(before.progression.status).toBe('MAINTAIN');

      // Referências de preenchimento automático permanecem independentes por modelo!
      const tplADetail = await services.templateLibraryService.getTemplateDetails(tplA.id);
      const tplBDetail = await services.templateLibraryService.getTemplateDetails(tplB.id);
      expect(tplADetail?.exercises[0]!.sets[0]!.latestReference?.latestReps).toBe(12);
      expect(tplBDetail?.exercises[0]!.sets[0]!.latestReference?.latestReps).toBe(11);

      // Retifica sessão antiga (s2: 11 -> 12 reps, 50 -> 55 kg)!
      await services.workoutSessionService.rectifyCompletedSession(
        s2.session.id,
        {
          sets: [
            {
              setId: s2.exercises[0]!.sets[0]!.set.id,
              update: { executedLoad: 55, executedReps: 12 },
            },
          ],
        },
        { confirmHistoricalRectification: true },
      );

      const after = await services.performanceAnalysisService.getExerciseAnalysis(bench.id, {
        referenceDate: '2026-12-21',
      });
      expect(after.personalRecords.bestLoad?.value).toBe(55);
      expect(after.chartSeries.loadEvolution.map((p) => p.value)).toEqual([50, 55, 50]);

      // Ajusta s3 para 55kg x 12 para testar transição MAINTAIN -> INCREASE.
      await services.workoutSessionService.rectifyCompletedSession(
        s3.session.id,
        {
          sets: [
            {
              setId: s3Set.id,
              update: { executedLoad: 55, executedReps: 12 },
            },
          ],
        },
        { confirmHistoricalRectification: true },
      );

      const increased = await services.performanceAnalysisService.getExerciseAnalysis(bench.id, {
        referenceDate: '2026-12-21',
      });
      expect(increased.progression.status).toBe('INCREASE');
      expect(increased.progression.suggestedLoad).toBe(57.5);

      // Ignorar e restaurar sugestão.
      await services.performanceAnalysisService.dismissCurrentSuggestion(
        bench.id,
        increased.progression.suggestionSignature,
      );
      const dismissed = await services.performanceAnalysisService.getExerciseAnalysis(bench.id, {
        referenceDate: '2026-12-21',
      });
      expect(dismissed.progression.isDismissed).toBe(true);

      await services.performanceAnalysisService.restoreDismissedSuggestion(bench.id);
      const restored = await services.performanceAnalysisService.getExerciseAnalysis(bench.id, {
        referenceDate: '2026-12-21',
      });
      expect(restored.progression.isDismissed).toBe(false);

      // Exporta e reimporta backup preservando configurações de progressão.
      await services.performanceAnalysisService.updateProgressionSettings(bench.id, {
        targetRepsMin: 6,
        targetRepsMax: 10,
        weightIncrement: 5,
        loadUnit: 'kg',
      });
      const exported = await services.backupService.exportJsonBackup();
      expect(exported.envelope.schemaVersion).toBe(2);
      expect(exported.envelope.data.exerciseProgressionSettings).toHaveLength(1);
      expect(exported.envelope.data.exerciseProgressionSettings[0]?.targetRepsMax).toBe(10);

      await services.backupService.importJsonBackup(exported.content, {
        mode: 'REPLACE',
        confirmDestructiveReplace: true,
      });
      const afterRestore = await services.performanceAnalysisService.getExerciseAnalysis(bench.id, {
        referenceDate: '2026-12-21',
      });
      expect(afterRestore.settings.targetRepsMin).toBe(6);
      expect(afterRestore.settings.targetRepsMax).toBe(10);
      expect(afterRestore.settings.weightIncrement).toBe(5);
      expect(afterRestore.progression.status).toBe('INCREASE');
      expect(afterRestore.progression.suggestedLoad).toBe(60);
    } finally {
      await ctx.close();
    }
  });
});
