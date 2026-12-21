import { BackupService, WorkoutPersistenceService } from '@/services';

import {
  createSequentialClock,
  createTestDatabaseContext,
} from '../../helpers/nodeSqliteTestDriver';

describe('Falhas transacionais e atomicidade (BEGIN IMMEDIATE + SAVEPOINT)', () => {
  it('desfaz apenas o SAVEPOINT aninhado mantendo a transação externa íntegra', async () => {
    const ctx = await createTestDatabaseContext({ clock: createSequentialClock() });
    try {
      await ctx.unitOfWork.runInTransaction(async (scope) => {
        await scope.repositories.exercises.create({
          name: 'Supino Reto',
          muscleGroup: 'Peito',
          equipment: 'Barra',
          loadModality: 'EXTERNAL_TOTAL',
        });

        await expect(
          scope.savepoint(async (inner) => {
            await inner.repositories.exercises.create({
              name: 'Temporário Falho',
              muscleGroup: 'Peito',
              equipment: 'Barra',
              loadModality: 'EXTERNAL_TOTAL',
            });
            throw new Error('Falha simulada no savepoint');
          }),
        ).rejects.toThrow('Falha simulada no savepoint');
      });

      const all = await ctx.unitOfWork.repositories.exercises.listAllRecords();
      expect(all.map((item) => item.name)).toEqual(['Supino Reto']);
    } finally {
      await ctx.close();
    }
  });

  it('reverte o Check-in inteiro quando ocorre erro na gravação da referência', async () => {
    let failNextReferenceInsert = false;
    const clock = createSequentialClock('2026-12-20T10:00:00.000Z');
    const ctx = await createTestDatabaseContext({
      clock,
      driverOptions: {
        beforeRun: (sql) => {
          if (
            failNextReferenceInsert &&
            sql.includes('INSERT INTO template_set_latest_references')
          ) {
            throw new Error('SQLITE_FULL: disco cheio simulado');
          }
        },
      },
    });

    try {
      const repos = ctx.unitOfWork.repositories;
      const service = new WorkoutPersistenceService(ctx.unitOfWork, clock);

      const ex = await repos.exercises.create({
        name: 'Remada Curvada',
        muscleGroup: 'Costas',
        equipment: 'Barra',
        loadModality: 'EXTERNAL_TOTAL',
      });
      const tpl = await repos.workoutTemplates.create({
        title: 'Treino 2 — Costas',
        status: 'DRAFT',
      });
      const tplEx = await repos.workoutTemplateExercises.add(
        { templateId: tpl.id, exerciseId: ex.id },
        { confirmStructuralChange: true },
      );
      const tplSet = await repos.workoutTemplateSets.add(
        { templateExerciseId: tplEx.id, initialLoad: 30, initialReps: 12 },
        { confirmStructuralChange: true },
      );
      await repos.workoutTemplates.activate(tpl.id);

      const session = await service.createSessionFromTemplate({
        templateId: tpl.id,
        sessionDate: '2026-12-20',
        localStartTime: '08:00:00',
        timezoneOffsetMinutes: -180,
      });
      const setId = session.exercises[0]!.sets[0]!.id;
      await repos.sessionSets.updateExecution(setId, {
        executedLoad: 35,
        executedReps: 10,
        completionStatus: 'COMPLETED',
      });

      failNextReferenceInsert = true;
      await expect(service.completeSessionCheckIn(session.session.id)).rejects.toMatchObject({
        code: 'ERR-INT-001',
      });

      // Sessão deve permanecer IN_PROGRESS e nenhuma referência gravada.
      expect((await repos.workoutSessions.findById(session.session.id))?.status).toBe(
        'IN_PROGRESS',
      );
      expect(await repos.latestReferences.findByTemplateSetId(tplSet.id)).toBeNull();
    } finally {
      await ctx.close();
    }
  });

  it('restaura 100% dos dados prévios se um REPLACE falhar após o purge', async () => {
    let failInsertDuringReplace = false;
    const clock = createSequentialClock('2026-12-20T10:00:00.000Z');
    const ctx = await createTestDatabaseContext({
      clock,
      driverOptions: {
        beforeRun: (sql) => {
          if (failInsertDuringReplace && sql.includes('INSERT INTO exercises')) {
            throw new Error('Falha simulada durante REPLACE');
          }
        },
      },
    });

    try {
      await ctx.unitOfWork.repositories.exercises.create({
        name: 'Exercício Preservado',
        muscleGroup: 'Ombros',
        equipment: 'Halter',
        loadModality: 'EXTERNAL_UNILATERAL',
      });
      const backupService = new BackupService(ctx.unitOfWork, clock);
      const exported = await backupService.exportJsonBackup();

      failInsertDuringReplace = true;
      await expect(
        backupService.importJsonBackup(exported.content, {
          mode: 'REPLACE',
          confirmDestructiveReplace: true,
        }),
      ).rejects.toMatchObject({ code: 'ERR-INT-001' });

      failInsertDuringReplace = false;
      const exercises = await ctx.unitOfWork.repositories.exercises.listAllRecords();
      expect(exercises.map((item) => item.name)).toEqual(['Exercício Preservado']);

      const logs = await ctx.unitOfWork.repositories.backupAuditLogs.listRecent(5);
      expect(logs[0]?.status).toBe('ROLLED_BACK');
    } finally {
      await ctx.close();
    }
  });
});
