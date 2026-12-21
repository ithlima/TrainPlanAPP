import { isAppError } from '@/domain';

import {
  createSequentialClock,
  createTestDatabaseContext,
} from '../../helpers/nodeSqliteTestDriver';

describe('Integridade referencial, CHECK constraints e índices únicos parciais', () => {
  it('mantém PRAGMA foreign_keys = 1 e bloqueia ON DELETE RESTRICT', async () => {
    const ctx = await createTestDatabaseContext({ clock: createSequentialClock() });
    try {
      const fk = await ctx.driver.getFirst<{ foreign_keys: number }>('PRAGMA foreign_keys;');
      expect(fk?.foreign_keys).toBe(1);

      const ex = await ctx.unitOfWork.repositories.exercises.create({
        name: 'Búlgaro',
        muscleGroup: 'Quadríceps',
        equipment: 'Halter',
        loadModality: 'EXTERNAL_UNILATERAL',
      });
      const tpl = await ctx.unitOfWork.repositories.workoutTemplates.create({
        title: 'Treino 1 — Quadríceps',
        status: 'DRAFT',
      });
      await ctx.unitOfWork.repositories.workoutTemplateExercises.add(
        { templateId: tpl.id, exerciseId: ex.id },
        { confirmStructuralChange: true },
      );

      try {
        await ctx.unitOfWork.repositories.maintenance.assertForeignKeys();
        await ctx.initialized.transactionManager.executor.run(
          'DELETE FROM exercises WHERE id = ?;',
          [ex.id],
        );
        throw new Error('Deveria ter bloqueado exclusão física referenciada.');
      } catch (error) {
        expect(isAppError(error)).toBe(true);
        if (isAppError(error)) {
          expect(error.code).toBe('ERR-INT-FK');
        }
      }
    } finally {
      await ctx.close();
    }
  });

  it('impõe CHECK constraints diretamente no SQLite', async () => {
    const ctx = await createTestDatabaseContext({ clock: createSequentialClock() });
    try {
      const exec = ctx.initialized.transactionManager.executor;

      await expect(
        exec.run(
          `INSERT INTO workout_sessions (
            id, session_date, started_at, local_start_time, completed_at, timezone_offset_minutes,
            status, creation_type, source_template_id, source_template_version,
            workout_title_snapshot, notes, created_at, updated_at, deleted_at
          ) VALUES ('s1', '2026-12-21', '2026-12-21T10:00:00.000Z', '07:00:00', NULL, -180,
            'COMPLETED', 'FREE', NULL, NULL, 'Livre', NULL, '2026-12-21T10:00:00.000Z', '2026-12-21T10:00:00.000Z', NULL);`,
        ),
      ).rejects.toMatchObject({ code: 'ERR-VAL-CONSTRAINT' });

      await expect(
        exec.run(
          `INSERT INTO workout_sessions (
            id, session_date, started_at, local_start_time, completed_at, timezone_offset_minutes,
            status, creation_type, source_template_id, source_template_version,
            workout_title_snapshot, notes, created_at, updated_at, deleted_at
          ) VALUES ('s2', '2026-12-21', '2026-12-21T10:00:00.000Z', '07:00:00', NULL, -180,
            'IN_PROGRESS', 'FREE', 'tpl-x', 1, 'Livre', NULL, '2026-12-21T10:00:00.000Z', '2026-12-21T10:00:00.000Z', NULL);`,
        ),
      ).rejects.toMatchObject({ code: 'ERR-VAL-CONSTRAINT' });
    } finally {
      await ctx.close();
    }
  });

  it('garante índices únicos parciais para nome ativo, sessão IN_PROGRESS e REST_DAY', async () => {
    const ctx = await createTestDatabaseContext({ clock: createSequentialClock() });
    try {
      const repos = ctx.unitOfWork.repositories;

      const ex1 = await repos.exercises.create({
        name: 'Elevação Pélvica',
        muscleGroup: 'Glúteos',
        equipment: 'Barra',
        loadModality: 'EXTERNAL_TOTAL',
      });
      // Duplicidade ignorando acentos e caixa.
      await expect(
        repos.exercises.create({
          name: 'elevacao pelvica',
          muscleGroup: 'Glúteos',
          equipment: 'Barra',
          loadModality: 'EXTERNAL_TOTAL',
        }),
      ).rejects.toMatchObject({ code: 'ERR-DOM-001' });

      // Arquivar libera o nome para novo exercício ativo, mas bloqueia desarquivar colidente.
      await repos.exercises.archive(ex1.id);
      await repos.exercises.create({
        name: 'elevacao pelvica',
        muscleGroup: 'Glúteos',
        equipment: 'Máquina',
        loadModality: 'EXTERNAL_TOTAL',
      });
      await expect(repos.exercises.unarchive(ex1.id)).rejects.toMatchObject({
        code: 'ERR-DOM-002',
      });

      // Apenas uma sessão IN_PROGRESS simultaneamente.
      await repos.workoutSessions.create({
        creationType: 'FREE',
        sessionDate: '2026-12-21',
        startedAt: '2026-12-21T10:00:00.000Z',
        localStartTime: '07:00:00',
        timezoneOffsetMinutes: -180,
        workoutTitleSnapshot: 'Sessão Livre A',
      });
      await expect(
        repos.workoutSessions.create({
          creationType: 'FREE',
          sessionDate: '2026-12-21',
          startedAt: '2026-12-21T11:00:00.000Z',
          localStartTime: '08:00:00',
          timezoneOffsetMinutes: -180,
          workoutTitleSnapshot: 'Sessão Livre B',
        }),
      ).rejects.toMatchObject({ code: 'ERR-DOM-003' });

      // Apenas um REST_DAY ativo por data civil.
      await repos.calendarDayOverrides.create({
        calendarDate: '2026-12-25',
        overrideType: 'REST_DAY',
      });
      await expect(
        repos.calendarDayOverrides.create({
          calendarDate: '2026-12-25',
          overrideType: 'REST_DAY',
        }),
      ).rejects.toMatchObject({ code: 'ERR-VAL-CONSTRAINT' });
    } finally {
      await ctx.close();
    }
  });
});
