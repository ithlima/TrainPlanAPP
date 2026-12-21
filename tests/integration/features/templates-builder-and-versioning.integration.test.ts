import {
  ExerciseService,
  TemplateBuilderService,
  TemplateLibraryService,
  WorkoutPersistenceService,
  templateStructureToDraft,
} from '@/services';

import {
  createSequentialClock,
  createTestDatabaseContext,
} from '../../helpers/nodeSqliteTestDriver';

describe('Módulos 2, 3, 4 e 5 — Builder, Biblioteca, Referências e Versionamento', () => {
  it('salva exemplo canônico, suporta rascunho, versiona sem apagar referências e preserva sessões antigas', async () => {
    const clock = createSequentialClock('2026-12-10T10:00:00.000Z');
    const ctx = await createTestDatabaseContext({ clock });
    const exerciseService = new ExerciseService(ctx.unitOfWork);
    const builder = new TemplateBuilderService(ctx.unitOfWork);
    const library = new TemplateLibraryService(ctx.unitOfWork, clock);
    const persistence = new WorkoutPersistenceService(ctx.unitOfWork, clock);

    try {
      const bulgaro = await exerciseService.createExercise({
        name: 'Búlgaro',
        muscleGroup: 'Quadríceps',
        equipment: 'Halteres',
        loadModality: 'EXTERNAL_UNILATERAL',
        defaultLoadUnit: 'kg',
      });
      const elevacao = await exerciseService.createExercise({
        name: 'Elevação pélvica',
        muscleGroup: 'Glúteos',
        equipment: 'Barra',
        loadModality: 'EXTERNAL_TOTAL',
        defaultLoadUnit: 'kg',
      });
      const extensora = await exerciseService.createExercise({
        name: 'Cadeira extensora',
        muscleGroup: 'Quadríceps',
        equipment: 'Máquina',
        loadModality: 'EXTERNAL_TOTAL',
        defaultLoadUnit: 'kg',
      });

      // 1. Persistência de rascunho incompleto e retomada até publicação.
      const savedDraft = await builder.saveDraft({
        title: 'Treino 2 — Costas',
        notes: null,
        exercises: [
          {
            exerciseId: elevacao.id,
            displayOrder: 1,
            notes: null,
            sets: [],
          },
        ],
      });
      expect(savedDraft.template.template.status).toBe('DRAFT');
      expect(await library.listTemplates({ status: 'DRAFT' })).toHaveLength(1);
      expect(await library.listTemplates({ status: 'ACTIVE' })).toHaveLength(0);
      await library.discardDraft(savedDraft.template.template.id);
      expect(await library.listTemplates({ status: 'DRAFT' })).toHaveLength(0);

      // 2. Exemplo canônico com cargas decimais, reps diferentes e quantidades distintas.
      const created = await builder.saveTemplate({
        title: 'Treino 1 — Quadríceps',
        notes: 'Ficha principal',
        exercises: [
          {
            exerciseId: bulgaro.id,
            displayOrder: 1,
            notes: null,
            sets: [
              { setOrder: 1, initialReps: 12, initialLoad: 10, loadUnit: 'kg' },
              { setOrder: 2, initialReps: 12, initialLoad: 10.5, loadUnit: 'kg' },
              { setOrder: 3, initialReps: 10, initialLoad: 12.5, loadUnit: 'kg' },
            ],
          },
          {
            exerciseId: elevacao.id,
            displayOrder: 2,
            notes: null,
            sets: [
              { setOrder: 1, initialReps: 12, initialLoad: 40, loadUnit: 'kg' },
              { setOrder: 2, initialReps: 10, initialLoad: 40, loadUnit: 'kg' },
            ],
          },
          {
            exerciseId: extensora.id,
            displayOrder: 3,
            notes: null,
            sets: [
              { setOrder: 1, initialReps: 15, initialLoad: 25, loadUnit: 'kg' },
              { setOrder: 2, initialReps: 12, initialLoad: 25, loadUnit: 'kg' },
              { setOrder: 3, initialReps: 12, initialLoad: 25, loadUnit: 'kg' },
              { setOrder: 4, initialReps: 10, initialLoad: 27.5, loadUnit: 'kg' },
            ],
          },
        ],
      });

      const templateId = created.template.template.id;
      expect(created.template.template.structuralVersion).toBe(1);
      expect(created.template.exercises).toHaveLength(3);
      expect(created.template.exercises[0]?.sets).toHaveLength(3);
      expect(created.template.exercises[1]?.sets).toHaveLength(2);
      expect(created.template.exercises[2]?.sets).toHaveLength(4);
      // Recém-criado: zero referências executadas.
      const initialDetails = await library.getTemplateDetails(templateId);
      expect(initialDetails?.hasRecordedExecutions).toBe(false);
      expect(initialDetails?.lastExecutionDate).toBeNull();

      // 3. Executa sessão e conclui Check-in para gerar Referência Mais Recente.
      const session = await persistence.createSessionFromTemplate({
        templateId,
        sessionDate: '2026-12-10',
        localStartTime: '07:00:00',
        timezoneOffsetMinutes: -180,
      });
      const bulgaroSet1Id = created.template.exercises[0]!.sets[0]!.set.id;
      const bulgaroSet2Id = created.template.exercises[0]!.sets[1]!.set.id;
      const sessionBulgaroSet1 = session.exercises[0]!.sets[0]!;
      const sessionBulgaroSet2 = session.exercises[0]!.sets[1]!;

      await ctx.unitOfWork.repositories.sessionSets.updateExecution(sessionBulgaroSet1.id, {
        executedLoad: 14,
        executedReps: 12,
        completionStatus: 'COMPLETED',
      });
      await ctx.unitOfWork.repositories.sessionSets.updateExecution(sessionBulgaroSet2.id, {
        executedLoad: 15,
        executedReps: 10,
        completionStatus: 'COMPLETED',
      });
      await persistence.completeSessionCheckIn(session.session.id, {
        pendingStrategy: 'MARK_ALL_COMPLETED',
      });

      const afterCheckIn = await library.getTemplateDetails(templateId);
      expect(afterCheckIn?.hasRecordedExecutions).toBe(true);
      expect(afterCheckIn?.lastExecutionDate).toBe('2026-12-10');
      expect(afterCheckIn?.exercises[0]?.sets[0]?.set.initialLoad).toBe(10);
      expect(afterCheckIn?.exercises[0]?.sets[0]?.latestReference?.latestLoad).toBe(14);

      // 4. Edição estrutural: sem confirmação é bloqueada.
      const editDraft = templateStructureToDraft(created.template);
      const structuralDraft = {
        ...editDraft,
        exercises: [
          {
            ...editDraft.exercises[0]!,
            sets: [
              editDraft.exercises[0]!.sets[0]!,
              editDraft.exercises[0]!.sets[1]!,
              // Adiciona 4ª série ao Búlgaro e remove a 3ª antiga.
              { setOrder: 3, initialReps: 8, initialLoad: 16, loadUnit: 'kg' as const },
            ],
          },
          // Reordena Extensora antes de Elevação pélvica.
          editDraft.exercises[2]!,
          editDraft.exercises[1]!,
        ],
      };

      await expect(builder.saveTemplate(structuralDraft)).rejects.toMatchObject({
        code: 'ERR-DOM-STRUCTURAL-CONFIRMATION',
      });

      // Com confirmação: incrementa exatamente 1 vez (v1 → v2), preserva IDs estáveis e referências das séries mantidas!
      const v2 = await builder.saveTemplate(structuralDraft, { confirmStructuralChange: true });
      expect(v2.versionIncremented).toBe(true);
      expect(v2.template.template.structuralVersion).toBe(2);
      expect(v2.template.exercises[0]?.sets[0]?.set.id).toBe(bulgaroSet1Id);
      expect(v2.template.exercises[0]?.sets[0]?.latestReference?.latestLoad).toBe(14);
      expect(v2.template.exercises[0]?.sets[1]?.set.id).toBe(bulgaroSet2Id);
      expect(v2.template.exercises[0]?.sets[1]?.latestReference?.latestLoad).toBe(15);
      // Nova série nasce sem referência executada.
      expect(v2.template.exercises[0]?.sets[2]?.latestReference).toBeNull();
      // Ordem dos exercícios atualizada.
      expect(v2.template.exercises.map((item) => item.exercise.exerciseNameSnapshot)).toEqual([
        'Búlgaro',
        'Cadeira extensora',
        'Elevação pélvica',
      ]);

      // Sessão antiga preservada 100% intacta (versão 1 e ordem original).
      const oldSession = await ctx.unitOfWork.repositories.workoutSessions.findWithDetailsById(
        session.session.id,
      );
      expect(oldSession?.session.sourceTemplateVersion).toBe(1);
      expect(oldSession?.exercises.map((item) => item.exercise.exerciseNameSnapshot)).toEqual([
        'Búlgaro',
        'Elevação pélvica',
        'Cadeira extensora',
      ]);

      // 5. Alterar título incrementa versão (v2 → v3).
      const v3 = await builder.saveTemplate({
        ...templateStructureToDraft(v2.template),
        title: 'Treino 1 — Quadríceps e Glúteos',
      });
      expect(v3.versionIncremented).toBe(true);
      expect(v3.template.template.structuralVersion).toBe(3);

      // 6. Biblioteca: busca por título e por exercício, duplicação limpa e arquivamento.
      expect(await library.listTemplates({ query: 'extensora', status: 'ACTIVE' })).toHaveLength(1);
      const copy = await library.duplicateTemplate(templateId);
      expect(copy.template.title).toBe('Treino 1 — Quadríceps e Glúteos (cópia)');
      expect(copy.template.structuralVersion).toBe(1);
      expect(copy.exercises[0]?.sets[0]?.latestReference).toBeNull();

      await library.archiveTemplate(copy.template.id, '2026-12-21');
      expect(await library.listTemplates({ status: 'ARCHIVED' })).toHaveLength(1);
    } finally {
      await ctx.close();
    }
  });
});
