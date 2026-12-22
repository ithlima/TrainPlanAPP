import { createAppServices } from '@/bootstrap';

import {
  createSequentialClock,
  createTestDatabaseContext,
} from '../../helpers/nodeSqliteTestDriver';

describe('CalendarService — Calendário mensal/semanal, programação e histórico por data', () => {
  it('gerencia programação semanal, múltiplos modelos, descanso, histórico múltiplo e isolamento da agenda', async () => {
    const clock = createSequentialClock('2026-12-21T10:00:00.000Z');
    const ctx = await createTestDatabaseContext({ clock });
    const services = createAppServices(ctx.unitOfWork, clock);

    try {
      const ex1 = await services.exerciseService.createExercise({
        name: 'Búlgaro',
        muscleGroup: 'Quadríceps',
        equipment: 'Halteres',
        loadModality: 'EXTERNAL_UNILATERAL',
      });
      const ex2 = await services.exerciseService.createExercise({
        name: 'Remada curvada',
        muscleGroup: 'Costas',
        equipment: 'Barra',
        loadModality: 'EXTERNAL_TOTAL',
      });

      const tplQuad = (
        await services.templateBuilderService.saveTemplate({
          title: 'Treino 1 — Quadríceps',
          notes: null,
          exercises: [
            {
              exerciseId: ex1.id,
              displayOrder: 1,
              notes: null,
              sets: [{ setOrder: 1, initialLoad: 10, initialReps: 12, loadUnit: 'kg' }],
            },
          ],
        })
      ).template.template;
      const tplCostas = (
        await services.templateBuilderService.saveTemplate({
          title: 'Treino 2 — Costas',
          notes: null,
          exercises: [
            {
              exerciseId: ex2.id,
              displayOrder: 1,
              notes: null,
              sets: [{ setOrder: 1, initialLoad: 35, initialReps: 10, loadUnit: 'kg' }],
            },
          ],
        })
      ).template.template;

      // Programação semanal: Segunda (1) com 2 modelos, Terça (2) Costas, Quarta (3) Descanso.
      const seg1 = await services.calendarService.addWeeklyWorkout(1, tplQuad.id);
      const seg2 = await services.calendarService.addWeeklyWorkout(1, tplCostas.id);
      await services.calendarService.addWeeklyWorkout(2, tplCostas.id);
      await services.calendarService.setWeeklyRestDay(3, 'Recuperação');

      const schedule = await services.calendarService.getWeeklySchedule();
      const monday = schedule.find((d) => d.dayOfWeek === 1)!;
      expect(monday.entries).toHaveLength(2);
      expect(schedule.find((d) => d.dayOfWeek === 3)?.isRestDay).toBe(true);

      // Reordena modelos da segunda-feira.
      await services.calendarService.reorderWeeklyDayEntries(1, [seg2.id, seg1.id]);
      const mondayReordered = (await services.calendarService.getWeeklySchedule()).find(
        (d) => d.dayOfWeek === 1,
      )!;
      expect(mondayReordered.entries[0]?.templateTitle).toBe('Treino 2 — Costas');

      // Mês de dezembro/2026: planejados NÃO contam como concluídos.
      const monthBefore = await services.calendarService.getMonthView(2026, 12);
      expect(monthBefore.periodSummary.completedSessionsCount).toBe(0);
      expect(monthBefore.periodSummary.plannedDaysCount).toBeGreaterThan(0);
      expect(monthBefore.periodSummary.restDaysCount).toBeGreaterThan(0);

      // Na Quarta 2026-12-23 (marcada como Descanso!), usuário conclui 2 treinos diferentes no mesmo dia.
      const s1 = await services.workoutSessionService.startSessionFromTemplate({
        templateId: tplQuad.id,
        sessionDate: '2026-12-23',
      });
      await services.workoutSessionService.saveSetExecution(s1.exercises[0]!.sets[0]!.set.id, {
        executedLoad: 12.5,
        executedReps: 12,
        completionStatus: 'COMPLETED',
      });
      await services.workoutSessionService.completeCheckIn(s1.session.id);

      const s2 = await services.workoutSessionService.startFreeSession({
        title: 'Treino Extra Noite',
        sessionDate: '2026-12-23',
      });
      const s2Ex = await services.workoutSessionService.addExerciseToSession(s2.session.id, ex2.id);
      const s2Set = await services.workoutSessionService.addExtraSet(s2Ex.id, 'kg');
      await services.workoutSessionService.saveSetExecution(s2Set.id, {
        executedLoad: 40,
        executedReps: 8,
        completionStatus: 'COMPLETED',
      });
      await services.workoutSessionService.completeCheckIn(s2.session.id);

      // Sessão interrompida na Terça 2026-12-22 (planejada para Costas).
      const sInt = await services.workoutSessionService.startSessionFromTemplate({
        templateId: tplCostas.id,
        sessionDate: '2026-12-22',
      });
      await services.workoutSessionService.interruptSession(sInt.session.id);

      // Verifica detalhe da Quarta (sobreposição Descanso + 2 sessões concluídas).
      const wedDetail = await services.calendarService.getDayDetail('2026-12-23');
      expect(wedDetail.isRestDay).toBe(true);
      expect(wedDetail.hasRestDayOverlap).toBe(true);
      expect(wedDetail.completedSessions).toHaveLength(2);
      expect(wedDetail.completedSessions[0]?.exercises[0]?.sets[0]?.set.executedLoad).toBeDefined();

      // Visão semanal de 2026-12-21..2026-12-27.
      const week = await services.calendarService.getWeekView('2026-12-23');
      expect(week.periodSummary.completedSessionsCount).toBe(2);
      expect(week.periodSummary.activeWorkoutDaysCount).toBe(1);
      expect(week.days.find((d) => d.date === '2026-12-23')?.badge).toBe('MIXED');
      expect(week.days.find((d) => d.date === '2026-12-22')?.interruptedSessionsCount).toBe(1);

      // Alterar/mover/remover programação NÃO apaga nem modifica sessões antigas.
      await services.calendarService.moveWeeklyScheduleEntry(seg2.id, 5);
      await services.calendarService.removeWeeklyScheduleEntry(seg1.id);
      const wedAfterScheduleChange = await services.calendarService.getDayDetail('2026-12-23');
      expect(wedAfterScheduleChange.completedSessions).toHaveLength(2);
      const tueAfter = await services.calendarService.getDayDetail('2026-12-22');
      expect(tueAfter.interruptedSessions).toHaveLength(1);
    } finally {
      await ctx.close();
    }
  });
});
