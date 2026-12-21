import { WorkoutPersistenceService } from '@/services';

import {
  createSequentialClock,
  createTestDatabaseContext,
} from '../../helpers/nodeSqliteTestDriver';

describe('Repositórios (9 obrigatórios), preservação e algoritmo TX-06', () => {
  it('distingue prescrição inicial, última referência, planejado e executado e protege histórico', async () => {
    const clock = createSequentialClock('2026-12-10T10:00:00.000Z');
    const ctx = await createTestDatabaseContext({ clock });
    const repos = ctx.unitOfWork.repositories;
    const service = new WorkoutPersistenceService(ctx.unitOfWork, clock);

    try {
      // 1. ExerciseRepository + WeeklyScheduleRepository
      const ex1 = await repos.exercises.create({
        name: 'Búlgaro',
        muscleGroup: 'Quadríceps',
        equipment: 'Halter',
        loadModality: 'EXTERNAL_UNILATERAL',
      });
      const ex2 = await repos.exercises.create({
        name: 'Cadeira Extensora',
        muscleGroup: 'Quadríceps',
        equipment: 'Máquina',
        loadModality: 'EXTERNAL_TOTAL',
      });
      expect(await repos.exercises.search({ query: 'bulgaro' })).toHaveLength(1);

      // 2. WorkoutTemplateRepository + Exercise + Set
      const tpl = await repos.workoutTemplates.create({
        title: 'Treino 1 — Quadríceps',
        status: 'DRAFT',
      });
      const tplEx1 = await repos.workoutTemplateExercises.add(
        { templateId: tpl.id, exerciseId: ex1.id },
        { confirmStructuralChange: true },
      );
      const tplEx2 = await repos.workoutTemplateExercises.add(
        { templateId: tpl.id, exerciseId: ex2.id },
        { confirmStructuralChange: true },
      );
      // Reordenação com índice UNIQUE (+1000000) sem colisão.
      const reorderedEx = await repos.workoutTemplateExercises.reorder(
        tpl.id,
        [tplEx2.id, tplEx1.id],
        { confirmStructuralChange: true },
      );
      expect(reorderedEx.map((item) => item.id)).toEqual([tplEx2.id, tplEx1.id]);

      const s1 = await repos.workoutTemplateSets.add(
        { templateExerciseId: tplEx1.id, initialLoad: 10, initialReps: 12 },
        { confirmStructuralChange: true },
      );
      const s2 = await repos.workoutTemplateSets.add(
        { templateExerciseId: tplEx1.id, initialLoad: 10, initialReps: 10 },
        { confirmStructuralChange: true },
      );
      await repos.workoutTemplateSets.add(
        { templateExerciseId: tplEx2.id, initialLoad: 25, initialReps: 15 },
        { confirmStructuralChange: true },
      );
      await repos.workoutTemplateSets.reorder(tplEx1.id, [s2.id, s1.id], {
        confirmStructuralChange: true,
      });
      await repos.workoutTemplates.activate(tpl.id);

      const schedule = await repos.weeklySchedules.create({
        dayOfWeek: 1,
        entryType: 'WORKOUT',
        templateId: tpl.id,
      });
      expect(await repos.weeklySchedules.listByDay(1)).toHaveLength(1);
      expect((await repos.weeklySchedules.update(schedule.id, { notes: 'Foco força' })).notes).toBe(
        'Foco força',
      );

      // 3. Mudança estrutural em modelo ATIVO exige confirmação explícita.
      await expect(
        repos.workoutTemplateSets.add(
          { templateExerciseId: tplEx2.id, initialLoad: 25, initialReps: 12 },
          { confirmStructuralChange: false },
        ),
      ).rejects.toMatchObject({ code: 'ERR-DOM-STRUCTURAL-CONFIRMATION' });

      // 4. Sessão 1 (2026-12-10): pré-preenchida pela PRESCRIÇÃO INICIAL.
      const session1 = await service.createSessionFromTemplate({
        templateId: tpl.id,
        sessionDate: '2026-12-10',
        localStartTime: '07:00:00',
        timezoneOffsetMinutes: -180,
      });
      const ses1Ex1 = session1.exercises.find(
        (e) => e.exercise.sourceTemplateExerciseId === tplEx1.id,
      )!;
      const ses1Set1 = ses1Ex1.sets.find((s) => s.sourceTemplateSetId === s1.id)!;
      expect(ses1Set1.plannedSource).toBe('INITIAL_PRESCRIPTION');
      expect(ses1Set1.plannedLoad).toBe(10);
      expect(ses1Set1.executedLoad).toBeNull();

      // Executa 14 kg / 11 reps (planejado deve permanecer 10 / 12).
      const updatedSet1 = await repos.sessionSets.updateExecution(ses1Set1.id, {
        executedLoad: 14,
        executedReps: 11,
        completionStatus: 'COMPLETED',
      });
      expect(updatedSet1.plannedLoad).toBe(10);
      expect(updatedSet1.executedLoad).toBe(14);

      // Série extra na execução NÃO altera o modelo.
      const extraSet = await repos.sessionSets.add({
        sessionExerciseId: ses1Ex1.exercise.id,
        loadUnit: 'kg',
        plannedSource: 'NONE',
      });
      await repos.sessionSets.updateExecution(extraSet.id, {
        executedLoad: 10,
        executedReps: 8,
        completionStatus: 'COMPLETED',
      });
      expect(await repos.workoutTemplateSets.listByTemplateExercise(tplEx1.id)).toHaveLength(2);

      await service.completeSessionCheckIn(session1.session.id, {
        pendingStrategy: 'MARK_ALL_COMPLETED',
      });

      // Os 4 valores devem estar distintos e íntegros.
      expect((await repos.workoutTemplateSets.findById(s1.id))?.initialLoad).toBe(10);
      expect((await repos.latestReferences.findByTemplateSetId(s1.id))?.latestLoad).toBe(14);
      const frozenSet1 = await repos.sessionSets.findById(ses1Set1.id);
      expect(frozenSet1?.plannedLoad).toBe(10);
      expect(frozenSet1?.executedLoad).toBe(14);

      // Sessão COMPLETED é imutável contra edição comum.
      await expect(
        repos.sessionSets.updateExecution(ses1Set1.id, { executedLoad: 99, executedReps: 9 }),
      ).rejects.toMatchObject({ code: 'ERR-INT-002' });

      // Editar prescrição inicial e renomear exercício não altera referência nem snapshot histórico.
      await repos.workoutTemplateSets.updatePrescription(s1.id, { initialLoad: 12 });
      await repos.exercises.update(ex1.id, { name: 'Agachamento Búlgaro' });
      expect((await repos.latestReferences.findByTemplateSetId(s1.id))?.latestLoad).toBe(14);
      expect(
        (await repos.sessionExercises.findById(ses1Ex1.exercise.id))?.exerciseNameSnapshot,
      ).toBe('Búlgaro');

      // 5. Sessão 2 retroativa (2026-12-08): NÃO pode regredir a referência de 2026-12-10.
      const session2 = await service.createSessionFromTemplate({
        templateId: tpl.id,
        sessionDate: '2026-12-08',
        localStartTime: '07:00:00',
        timezoneOffsetMinutes: -180,
      });
      const ses2Set1 = session2.exercises
        .find((e) => e.exercise.sourceTemplateExerciseId === tplEx1.id)!
        .sets.find((s) => s.sourceTemplateSetId === s1.id)!;
      expect(ses2Set1.plannedSource).toBe('LATEST_REFERENCE');
      expect(ses2Set1.plannedLoad).toBe(14);
      await repos.sessionSets.updateExecution(ses2Set1.id, {
        executedLoad: 8,
        executedReps: 12,
        completionStatus: 'COMPLETED',
      });
      await service.completeSessionCheckIn(session2.session.id, {
        pendingStrategy: 'SKIP_PENDING',
      });
      expect((await repos.latestReferences.findByTemplateSetId(s1.id))?.latestLoad).toBe(14);
      expect((await repos.latestReferences.findByTemplateSetId(s1.id))?.executionDate).toBe(
        '2026-12-10',
      );

      // 6. Sessão INTERRUPTED não substitui referência.
      const session3 = await service.createSessionFromTemplate({
        templateId: tpl.id,
        sessionDate: '2026-12-15',
        localStartTime: '07:00:00',
        timezoneOffsetMinutes: -180,
      });
      const ses3Set1 = session3.exercises
        .find((e) => e.exercise.sourceTemplateExerciseId === tplEx1.id)!
        .sets.find((s) => s.sourceTemplateSetId === s1.id)!;
      await repos.sessionSets.updateExecution(ses3Set1.id, {
        executedLoad: 50,
        executedReps: 5,
        completionStatus: 'COMPLETED',
      });
      await repos.workoutSessions.markInterrupted(session3.session.id);
      await repos.latestReferences.reconcileForTemplateSets([s1.id]);
      expect((await repos.latestReferences.findByTemplateSetId(s1.id))?.latestLoad).toBe(14);

      // 7. Retificação auditada da sessão 1 (2026-12-10) atualiza referência para 16 kg.
      await service.rectifyCompletedSession(
        session1.session.id,
        { sets: [{ setId: ses1Set1.id, update: { executedLoad: 16, executedReps: 10 } }] },
        { confirmHistoricalRectification: true },
      );
      expect((await repos.latestReferences.findByTemplateSetId(s1.id))?.latestLoad).toBe(16);

      // 8. Soft-delete da sessão 1 reverte referência para a sessão 2 (8 kg, 2026-12-08).
      await service.softDeleteSession(session1.session.id, {
        confirmHistoricalRectification: true,
      });
      expect((await repos.latestReferences.findByTemplateSetId(s1.id))?.latestLoad).toBe(8);
      expect((await repos.latestReferences.findByTemplateSetId(s1.id))?.executionDate).toBe(
        '2026-12-08',
      );

      // Soft-delete da sessão 2 remove referência (volta a cair na prescrição inicial 12 kg).
      await service.softDeleteSession(session2.session.id, {
        confirmHistoricalRectification: true,
      });
      expect(await repos.latestReferences.findByTemplateSetId(s1.id)).toBeNull();

      // 9. Promoção de sessão FREE para novo modelo preserva sessão original intacta.
      const freeSession = await repos.workoutSessions.create({
        creationType: 'FREE',
        sessionDate: '2026-12-19',
        startedAt: '2026-12-19T12:00:00.000Z',
        localStartTime: '09:00:00',
        timezoneOffsetMinutes: -180,
        workoutTitleSnapshot: 'Treino Livre de Pernas',
      });
      const freeEx = await repos.sessionExercises.add({
        sessionId: freeSession.id,
        exerciseId: ex2.id,
      });
      const freeSet = await repos.sessionSets.add({
        sessionExerciseId: freeEx.id,
        loadUnit: 'kg',
      });
      await repos.sessionSets.updateExecution(freeSet.id, {
        executedLoad: 32.5,
        executedReps: 12,
        completionStatus: 'COMPLETED',
      });
      await service.completeSessionCheckIn(freeSession.id);

      const promoted = await service.promoteFreeSessionToTemplate(
        freeSession.id,
        'Novo Modelo — Pernas',
      );
      expect(promoted.template.createdFromSessionId).toBe(freeSession.id);
      expect(promoted.exercises[0]?.sets[0]?.set.initialLoad).toBe(32.5);
      const originalAfter = await repos.workoutSessions.findById(freeSession.id);
      expect(originalAfter?.creationType).toBe('FREE');
      expect(originalAfter?.sourceTemplateId).toBeNull();
    } finally {
      await ctx.close();
    }
  });
});
