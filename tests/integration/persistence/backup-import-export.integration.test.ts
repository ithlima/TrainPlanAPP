import { BackupService, WorkoutPersistenceService } from '@/services';

import {
  createSequentialClock,
  createTestDatabaseContext,
} from '../../helpers/nodeSqliteTestDriver';

async function seedRichDatabase(ctx: Awaited<ReturnType<typeof createTestDatabaseContext>>) {
  const clock = createSequentialClock('2026-12-01T10:00:00.000Z');
  const repos = ctx.unitOfWork.repositories;
  const service = new WorkoutPersistenceService(ctx.unitOfWork, clock);

  const ex = await repos.exercises.create({
    name: '=Elevação Pélvica',
    muscleGroup: 'Glúteos',
    equipment: 'Barra',
    loadModality: 'EXTERNAL_TOTAL',
  });
  const tpl = await repos.workoutTemplates.create({
    title: 'Treino A — Glúteos',
    status: 'DRAFT',
  });
  const tplEx = await repos.workoutTemplateExercises.add(
    { templateId: tpl.id, exerciseId: ex.id },
    { confirmStructuralChange: true },
  );
  const tplSet = await repos.workoutTemplateSets.add(
    { templateExerciseId: tplEx.id, initialLoad: 40, initialReps: 12 },
    { confirmStructuralChange: true },
  );
  await repos.workoutTemplates.activate(tpl.id);

  await repos.weeklySchedules.create({
    dayOfWeek: 3,
    entryType: 'WORKOUT',
    templateId: tpl.id,
  });

  const session = await service.createSessionFromTemplate({
    templateId: tpl.id,
    sessionDate: '2026-12-10',
    localStartTime: '07:30:00',
    timezoneOffsetMinutes: -180,
  });
  const setId = session.exercises[0]!.sets[0]!.id;
  await repos.sessionSets.updateExecution(setId, {
    executedLoad: 45,
    executedReps: 10,
    completionStatus: 'COMPLETED',
  });
  await service.completeSessionCheckIn(session.session.id);

  return { ex, tpl, tplSet, sessionId: session.session.id };
}

describe('Backup JSON versionado, deduplicação, restauração e CSV', () => {
  it('exporta JSON válido mesmo em banco vazio e exporta CSV com proteção anti-injection', async () => {
    const emptyCtx = await createTestDatabaseContext({ clock: createSequentialClock() });
    try {
      const emptyBackup = new BackupService(emptyCtx.unitOfWork, createSequentialClock());
      const exportedEmpty = await emptyBackup.exportJsonBackup();
      expect(exportedEmpty.envelope.app).toBe('AcadMarjor');
      expect(exportedEmpty.envelope.counts.exercises).toBe(0);
    } finally {
      await emptyCtx.close();
    }

    const ctx = await createTestDatabaseContext({ clock: createSequentialClock() });
    try {
      await seedRichDatabase(ctx);
      const backupService = new BackupService(ctx.unitOfWork, createSequentialClock());

      const csvHistory = await backupService.exportCsv('session_sets_history');
      expect(csvHistory.rowCount).toBe(1);
      expect(csvHistory.content).toContain("'=Elevação Pélvica");
      expect(csvHistory.content).toContain(',45,10,kg,40,12,INITIAL_PRESCRIPTION');

      const csvExercises = await backupService.exportCsv('exercises_catalog');
      expect(csvExercises.rowCount).toBe(1);

      const csvTemplates = await backupService.exportCsv('workout_templates_summary');
      expect(csvTemplates.rowCount).toBe(1);
    } finally {
      await ctx.close();
    }
  });

  it('rejeita JSON inválido/adulterado antes de escrever e grava auditoria REJECTED', async () => {
    const ctx = await createTestDatabaseContext({ clock: createSequentialClock() });
    try {
      const backupService = new BackupService(ctx.unitOfWork, createSequentialClock());
      await expect(
        backupService.importJsonBackup('{invalido', { mode: 'MERGE' }),
      ).rejects.toMatchObject({ code: 'ERR-BKP-001' });

      const exported = await backupService.exportJsonBackup();
      const tampered = exported.content.replace(exported.envelope.integrityHash, 'f'.repeat(64));
      await expect(
        backupService.importJsonBackup(tampered, { mode: 'MERGE' }),
      ).rejects.toMatchObject({ code: 'ERR-BKP-003' });

      const logs = await ctx.unitOfWork.repositories.backupAuditLogs.listRecent(10);
      expect(logs.filter((log) => log.status === 'REJECTED')).toHaveLength(2);
    } finally {
      await ctx.close();
    }
  });

  it('suporta MERGE idempotente (0 duplicados) e bloqueia REPLACE sem confirmação', async () => {
    const sourceCtx = await createTestDatabaseContext({ clock: createSequentialClock() });
    const targetCtx = await createTestDatabaseContext({ clock: createSequentialClock() });
    try {
      const seeded = await seedRichDatabase(sourceCtx);
      const sourceBackup = new BackupService(sourceCtx.unitOfWork, createSequentialClock());
      const exported = await sourceBackup.exportJsonBackup();

      const targetBackup = new BackupService(targetCtx.unitOfWork, createSequentialClock());

      // REPLACE sem confirmação explícita deve ser recusado sem tocar no banco.
      await expect(
        targetBackup.importJsonBackup(exported.content, { mode: 'REPLACE' }),
      ).rejects.toMatchObject({ code: 'ERR-BKP-CONFIRMATION-REQUIRED' });

      // Cria um exercício homônimo ativo no destino para testar remapeamento FK no MERGE.
      const localEx = await targetCtx.unitOfWork.repositories.exercises.create({
        name: '=elevacao pelvica',
        muscleGroup: 'Glúteos',
        equipment: 'Barra',
        loadModality: 'EXTERNAL_TOTAL',
      });
      // Cria sessão IN_PROGRESS no destino; qualquer sessão IN_PROGRESS importada seria convertida para INTERRUPTED.
      await targetCtx.unitOfWork.repositories.workoutSessions.create({
        creationType: 'FREE',
        sessionDate: '2026-12-21',
        startedAt: '2026-12-21T10:00:00.000Z',
        localStartTime: '07:00:00',
        timezoneOffsetMinutes: -180,
        workoutTitleSnapshot: 'Ativa Local',
      });

      const firstMerge = await targetBackup.importJsonBackup(exported.content, { mode: 'MERGE' });
      expect(firstMerge.collections.exercises.remapped).toBe(1);
      expect(firstMerge.totalInserted).toBeGreaterThan(0);
      expect(firstMerge.latestReferencesRebuilt).toBe(1);

      const importedTplEx =
        await targetCtx.unitOfWork.repositories.workoutTemplateExercises.listByTemplate(
          seeded.tpl.id,
        );
      expect(importedTplEx[0]?.exerciseId).toBe(localEx.id);

      // Reimportação do mesmo backup: 0 novos registros (ERR-BKP-006 informativo).
      const secondMerge = await targetBackup.importJsonBackup(exported.content, { mode: 'MERGE' });
      expect(secondMerge.nothingToImport).toBe(true);
      expect(secondMerge.totalInserted).toBe(0);

      // Restauração REPLACE confirmada substitui integralmente e reconstrói referências.
      const replaceReport = await targetBackup.importJsonBackup(exported.content, {
        mode: 'REPLACE',
        confirmDestructiveReplace: true,
      });
      expect(replaceReport.mode).toBe('REPLACE');
      expect(replaceReport.latestReferencesRebuilt).toBe(1);
      expect(await targetCtx.unitOfWork.repositories.exercises.listAllRecords()).toHaveLength(1);
      const ref = await targetCtx.unitOfWork.repositories.latestReferences.findByTemplateSetId(
        seeded.tplSet.id,
      );
      expect(ref?.latestLoad).toBe(45);
      expect(ref?.sourceSessionId).toBe(seeded.sessionId);
    } finally {
      await sourceCtx.close();
      await targetCtx.close();
    }
  });
});
