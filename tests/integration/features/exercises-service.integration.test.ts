import { ExerciseService, WorkoutPersistenceService } from '@/services';

import {
  createSequentialClock,
  createTestDatabaseContext,
} from '../../helpers/nodeSqliteTestDriver';

describe('ExerciseService (Módulo 1 — Exercícios)', () => {
  it('cadastra personalizados, pesquisa sem acento, edita isolado do histórico e arquiva/reativa', async () => {
    const clock = createSequentialClock('2026-12-20T10:00:00.000Z');
    const ctx = await createTestDatabaseContext({ clock });
    const service = new ExerciseService(ctx.unitOfWork);
    const persistence = new WorkoutPersistenceService(ctx.unitOfWork, clock);

    try {
      const created = await service.createExercise({
        name: 'Elevação pélvica',
        muscleGroup: 'Glúteos',
        equipment: 'Barra personalizada',
        loadModality: 'EXTERNAL_TOTAL',
        defaultLoadUnit: 'kg',
        notes: 'Apoio escapular',
      });

      // Duplicidade ignorando acentos e caixa.
      await expect(
        service.createExercise({
          name: 'ELEVACAO PELVICA',
          muscleGroup: 'Glúteos',
          equipment: 'Máquina',
          loadModality: 'EXTERNAL_TOTAL',
        }),
      ).rejects.toMatchObject({ code: 'ERR-DOM-001' });

      expect(await service.searchExercises({ query: 'elevacao' })).toHaveLength(1);

      // Cria sessão histórica e conclui para provar isolamento de snapshot.
      const session = await ctx.unitOfWork.repositories.workoutSessions.create({
        creationType: 'FREE',
        sessionDate: '2026-12-20',
        startedAt: '2026-12-20T10:00:00.000Z',
        localStartTime: '07:00:00',
        timezoneOffsetMinutes: -180,
        workoutTitleSnapshot: 'Treino Glúteos',
      });
      const sesEx = await ctx.unitOfWork.repositories.sessionExercises.add({
        sessionId: session.id,
        exerciseId: created.id,
      });
      const sesSet = await ctx.unitOfWork.repositories.sessionSets.add({
        sessionExerciseId: sesEx.id,
        loadUnit: 'kg',
      });
      await ctx.unitOfWork.repositories.sessionSets.updateExecution(sesSet.id, {
        executedLoad: 40,
        executedReps: 12,
        completionStatus: 'COMPLETED',
      });
      await persistence.completeSessionCheckIn(session.id);

      // Edita e arquiva no catálogo sem alterar snapshot histórico.
      const updated = await service.updateExercise(created.id, {
        name: 'Elevação pélvica na barra',
        defaultLoadUnit: 'lb',
      });
      expect(updated.name).toBe('Elevação pélvica na barra');
      expect(updated.defaultLoadUnit).toBe('lb');
      expect(
        (await ctx.unitOfWork.repositories.sessionExercises.findById(sesEx.id))
          ?.exerciseNameSnapshot,
      ).toBe('Elevação pélvica');

      await service.archiveExercise(created.id);
      expect(await service.searchExercises({ status: 'ACTIVE' })).toHaveLength(0);
      expect(await service.searchExercises({ status: 'ARCHIVED' })).toHaveLength(1);

      // Conflito ao reativar se existir ativo homônimo.
      await service.createExercise({
        name: 'elevacao pelvica na barra',
        muscleGroup: 'Glúteos',
        equipment: 'Máquina',
        loadModality: 'EXTERNAL_TOTAL',
      });
      await expect(service.unarchiveExercise(created.id)).rejects.toMatchObject({
        code: 'ERR-DOM-002',
      });
    } finally {
      await ctx.close();
    }
  });
});
