import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createAppServices } from '@/bootstrap';

import {
  createSequentialClock,
  createTestDatabaseContext,
} from '../../helpers/nodeSqliteTestDriver';

describe('Fluxos A e B, execução, atualização automática de referências e recuperação', () => {
  it('cobre registro livre, promoção para modelo sem duplicar sessão e indicadores/gráficos', async () => {
    const clock = createSequentialClock('2026-12-20T10:00:00.000Z');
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
      const crucifixo = await services.exerciseService.createExercise({
        name: 'Crucifixo',
        muscleGroup: 'Peito',
        equipment: 'Halteres',
        loadModality: 'EXTERNAL_UNILATERAL',
        defaultLoadUnit: 'kg',
      });

      const freeView = await services.workoutSessionService.startFreeSession({
        title: 'Treino Livre de Peito',
        sessionDate: '2026-12-20',
      });
      const ex1 = await services.workoutSessionService.addExerciseToSession(
        freeView.session.id,
        supino.id,
      );
      const ex2 = await services.workoutSessionService.addExerciseToSession(
        freeView.session.id,
        crucifixo.id,
      );

      await services.workoutSessionService.reorderSessionExercises(freeView.session.id, [
        ex2.id,
        ex1.id,
      ]);

      const set1 = await services.workoutSessionService.addExtraSet(ex1.id, 'kg');
      const set2 = await services.workoutSessionService.addExtraSet(ex1.id, 'kg');
      await services.workoutSessionService.saveSetExecution(set1.id, {
        executedLoad: 30,
        executedReps: 10,
        completionStatus: 'COMPLETED',
      });
      await services.workoutSessionService.saveSetExecution(set2.id, {
        executedLoad: 32.5,
        executedReps: 8,
        completionStatus: 'COMPLETED',
      });
      await services.workoutSessionService.removeSet(set2.id);

      const set3 = await services.workoutSessionService.addExtraSet(ex1.id, 'kg');
      await services.workoutSessionService.saveSetExecution(set3.id, {
        executedLoad: 35,
        executedReps: 6,
        completionStatus: 'COMPLETED',
      });

      // Duplo clique concorrente no Check-in conclui exatamente uma vez.
      const [first, second] = await Promise.all([
        services.workoutSessionService.completeCheckIn(freeView.session.id),
        services.workoutSessionService.completeCheckIn(freeView.session.id),
      ]);
      expect(first.session.id).toBe(second.session.id);
      expect(first.session.status).toBe('COMPLETED');
      expect(first.canSaveAsTemplate).toBe(true);

      // Salvar como modelo cria nova ficha sem duplicar nem alterar sessão original.
      const promoted = await services.workoutSessionService.saveFreeSessionAsTemplate(
        freeView.session.id,
        'Ficha Peito Promovida',
      );
      expect(promoted.template.createdFromSessionId).toBe(freeView.session.id);
      expect(promoted.exercises[0]?.sets[0]?.set.initialLoad).toBe(30);

      const history = await services.sessionReadModelService.listHistory();
      expect(history).toHaveLength(1);
      expect(history[0]?.session.creationType).toBe('FREE');

      const progress = await services.sessionReadModelService.getExerciseProgress(supino.id);
      expect(progress).toHaveLength(1);
      expect(progress[0]?.maxLoad).toBe(35);

      const dayStatus = await services.sessionReadModelService.getCalendarDayStatus('2026-12-20');
      expect(dayStatus.hasCompletedWorkout).toBe(true);
    } finally {
      await ctx.close();
    }
  });

  it('cobre exemplo Supino reto (20→22,5), séries extras, interrupção, edição posterior cronológica e modelos distintos', async () => {
    const clock = createSequentialClock('2026-12-01T10:00:00.000Z');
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
      const remada = await services.exerciseService.createExercise({
        name: 'Remada baixa',
        muscleGroup: 'Costas',
        equipment: 'Cabo / Polia',
        loadModality: 'EXTERNAL_TOTAL',
        defaultLoadUnit: 'kg',
      });

      const modelA = await services.templateBuilderService.saveTemplate({
        title: 'Modelo A — Peito',
        notes: null,
        exercises: [
          {
            exerciseId: supino.id,
            displayOrder: 1,
            notes: null,
            sets: [
              { setOrder: 1, initialLoad: 20, initialReps: 12, loadUnit: 'kg' },
              { setOrder: 2, initialLoad: 20, initialReps: 10, loadUnit: 'kg' },
              { setOrder: 3, initialLoad: 20, initialReps: 8, loadUnit: 'kg' },
            ],
          },
          {
            exerciseId: remada.id,
            displayOrder: 2,
            notes: null,
            sets: [{ setOrder: 1, initialLoad: 30, initialReps: 12, loadUnit: 'kg' }],
          },
        ],
      });
      const modelB = await services.templateBuilderService.saveTemplate({
        title: 'Modelo B — Superior',
        notes: null,
        exercises: [
          {
            exerciseId: supino.id,
            displayOrder: 1,
            notes: null,
            sets: [{ setOrder: 1, initialLoad: 15, initialReps: 15, loadUnit: 'kg' }],
          },
        ],
      });
      const modelAId = modelA.template.template.id;
      const modelBId = modelB.template.template.id;

      // 1ª sessão no Modelo A em 2026-12-05 (usa valores iniciais).
      const sessionOld = await services.workoutSessionService.startSessionFromTemplate({
        templateId: modelAId,
        sessionDate: '2026-12-05',
      });
      expect(sessionOld.exercises[0]?.sets[0]?.initialPrescription?.load).toBe(20);
      expect(sessionOld.exercises[0]?.sets[0]?.previousReference).toBeNull();
      const oldSet1 = sessionOld.exercises[0]!.sets[0]!.set.id;
      await services.workoutSessionService.saveSetExecution(oldSet1, {
        executedLoad: 20,
        executedReps: 12,
        completionStatus: 'COMPLETED',
      });
      await services.workoutSessionService.completeCheckIn(sessionOld.session.id, {
        pendingStrategy: 'MARK_ALL_COMPLETED',
      });

      // 2ª sessão no Modelo A em 2026-12-15: 22,5 kg / 12, 11, 9 + série extra isolada.
      const sessionNew = await services.workoutSessionService.startSessionFromTemplate({
        templateId: modelAId,
        sessionDate: '2026-12-15',
      });
      const s1 = sessionNew.exercises[0]!.sets[0]!.set.id;
      const s2 = sessionNew.exercises[0]!.sets[1]!.set.id;
      const s3 = sessionNew.exercises[0]!.sets[2]!.set.id;
      await services.workoutSessionService.saveSetExecution(s1, {
        executedLoad: 22.5,
        executedReps: 12,
        completionStatus: 'COMPLETED',
      });
      await services.workoutSessionService.saveSetExecution(s2, {
        executedLoad: 22.5,
        executedReps: 11,
        completionStatus: 'COMPLETED',
      });
      await services.workoutSessionService.saveSetExecution(s3, {
        executedLoad: 22.5,
        executedReps: 9,
        completionStatus: 'COMPLETED',
      });

      const extraSet = await services.workoutSessionService.addExtraSet(
        sessionNew.exercises[0]!.exercise.id,
        'kg',
      );
      await services.workoutSessionService.saveSetExecution(extraSet.id, {
        executedLoad: 25,
        executedReps: 6,
        completionStatus: 'COMPLETED',
      });

      await services.workoutSessionService.completeCheckIn(sessionNew.session.id, {
        pendingStrategy: 'SKIP_PENDING',
      });

      // Modelo A continua com 3 séries (extra não altera estrutura do modelo).
      const modelAAfter = await services.templateLibraryService.getTemplateDetails(modelAId);
      expect(modelAAfter?.exercises[0]?.sets).toHaveLength(3);
      expect(modelAAfter?.exercises[0]?.sets[0]?.set.initialLoad).toBe(20);
      expect(modelAAfter?.exercises[0]?.sets[0]?.latestReference?.latestLoad).toBe(22.5);
      expect(modelAAfter?.exercises[0]?.sets[0]?.latestReference?.latestReps).toBe(12);
      expect(modelAAfter?.exercises[0]?.sets[1]?.latestReference?.latestReps).toBe(11);
      expect(modelAAfter?.exercises[0]?.sets[2]?.latestReference?.latestReps).toBe(9);

      // Próxima utilização do Modelo A vem preenchida com 22,5 / 12, 11, 9 mantendo inicial 20 / 12, 10, 8.
      const nextSession = await services.workoutSessionService.startSessionFromTemplate({
        templateId: modelAId,
        sessionDate: '2026-12-18',
      });
      expect(nextSession.exercises[0]?.sets[0]?.initialPrescription).toEqual({
        load: 20,
        reps: 12,
        loadUnit: 'kg',
      });
      expect(nextSession.exercises[0]?.sets[0]?.previousReference).toEqual({
        load: 22.5,
        reps: 12,
        loadUnit: 'kg',
      });
      expect(nextSession.exercises[0]?.sets[1]?.previousReference?.reps).toBe(11);
      expect(nextSession.exercises[0]?.sets[2]?.previousReference?.reps).toBe(9);

      // Interromper esta sessão NÃO substitui a referência de 2026-12-15.
      await services.workoutSessionService.saveSetExecution(
        nextSession.exercises[0]!.sets[0]!.set.id,
        {
          executedLoad: 99,
          executedReps: 20,
          completionStatus: 'COMPLETED',
        },
      );
      await services.workoutSessionService.interruptSession(nextSession.session.id);
      const afterInterrupt = await services.templateLibraryService.getTemplateDetails(modelAId);
      expect(afterInterrupt?.exercises[0]?.sets[0]?.latestReference?.latestLoad).toBe(22.5);

      // Modelos diferentes com o mesmo exercício têm referências isoladas.
      const modelBDetails = await services.templateLibraryService.getTemplateDetails(modelBId);
      expect(modelBDetails?.exercises[0]?.sets[0]?.latestReference).toBeNull();

      // Editar sessão antiga (2026-12-05) hoje NÃO substitui referência mais recente (2026-12-15).
      await services.workoutSessionService.rectifyCompletedSession(
        sessionOld.session.id,
        { sets: [{ setId: oldSet1, update: { executedLoad: 18, executedReps: 12 } }] },
        { confirmHistoricalRectification: true },
      );
      const afterOldEdit = await services.templateLibraryService.getTemplateDetails(modelAId);
      expect(afterOldEdit?.exercises[0]?.sets[0]?.latestReference?.latestLoad).toBe(22.5);
      expect(afterOldEdit?.exercises[0]?.sets[0]?.latestReference?.executionDate).toBe(
        '2026-12-15',
      );

      // Editar sessão cronologicamente mais recente (2026-12-15) atualiza mantendo data de execução real.
      await services.workoutSessionService.rectifyCompletedSession(
        sessionNew.session.id,
        { sets: [{ setId: s1, update: { executedLoad: 24, executedReps: 10 } }] },
        { confirmHistoricalRectification: true },
      );
      const afterRecentEdit = await services.templateLibraryService.getTemplateDetails(modelAId);
      expect(afterRecentEdit?.exercises[0]?.sets[0]?.latestReference?.latestLoad).toBe(24);
      expect(afterRecentEdit?.exercises[0]?.sets[0]?.latestReference?.executionDate).toBe(
        '2026-12-15',
      );

      // Remover exercício do modelo preserva histórico das sessões antigas.
      await services.templateBuilderService.saveTemplate(
        {
          templateId: modelAId,
          title: 'Modelo A — Peito',
          notes: null,
          exercises: [
            {
              id: modelA.template.exercises[0]!.exercise.id,
              exerciseId: supino.id,
              displayOrder: 1,
              notes: null,
              sets: modelA.template.exercises[0]!.sets.map((s) => ({
                id: s.set.id,
                setOrder: s.set.setOrder,
                initialLoad: s.set.initialLoad,
                initialReps: s.set.initialReps,
                loadUnit: s.set.loadUnit,
              })),
            },
          ],
        },
        { confirmStructuralChange: true },
      );
      const oldSessionAfterRemoval = await services.workoutSessionService.getSessionView(
        sessionOld.session.id,
      );
      expect(oldSessionAfterRemoval?.exercises.map((e) => e.exercise.exerciseNameSnapshot)).toEqual(
        ['Supino reto', 'Remada baixa'],
      );

      // Gráficos e indicadores ignoram sessão interrompida.
      const progress = await services.sessionReadModelService.getExerciseProgress(supino.id);
      expect(progress).toHaveLength(2);
      const indicators =
        await services.sessionReadModelService.getDashboardIndicators('2026-12-16');
      expect(indicators.totalCompletedSessions).toBe(2);
    } finally {
      await ctx.close();
    }
  });

  it('recupera integralmente uma sessão IN_PROGRESS após fechamento inesperado do banco', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'acadmarjor-recovery-'));
    const dbPath = join(tempDir, 'session-recovery.db');
    const clock = createSequentialClock('2026-12-21T12:00:00.000Z');

    try {
      let savedSessionId = '';
      const ctx1 = await createTestDatabaseContext({ location: dbPath, clock });
      try {
        const services1 = createAppServices(ctx1.unitOfWork, clock);
        const ex = await services1.exerciseService.createExercise({
          name: 'Agachamento Livre',
          muscleGroup: 'Quadríceps',
          equipment: 'Barra',
          loadModality: 'EXTERNAL_TOTAL',
        });
        const session = await services1.workoutSessionService.startFreeSession({
          title: 'Treino Antes da Queda',
          sessionDate: '2026-12-21',
        });
        savedSessionId = session.session.id;
        const se = await services1.workoutSessionService.addExerciseToSession(
          savedSessionId,
          ex.id,
        );
        const ss = await services1.workoutSessionService.addExtraSet(se.id, 'kg');
        await services1.workoutSessionService.saveSetExecution(ss.id, {
          executedLoad: 60,
          executedReps: 8,
          completionStatus: 'COMPLETED',
        });
      } finally {
        await ctx1.close();
      }

      // Reabre banco simulando reinício do aplicativo.
      const ctx2 = await createTestDatabaseContext({ location: dbPath, clock });
      try {
        const services2 = createAppServices(ctx2.unitOfWork, clock);
        const recovered = await services2.workoutSessionService.getActiveInProgressSessionView();
        expect(recovered?.session.id).toBe(savedSessionId);
        expect(recovered?.session.workoutTitleSnapshot).toBe('Treino Antes da Queda');
        expect(recovered?.completedSetsCount).toBe(1);
        expect(recovered?.exercises[0]?.sets[0]?.set.executedLoad).toBe(60);
      } finally {
        await ctx2.close();
      }
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
