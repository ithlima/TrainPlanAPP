import {
  analyzeTemplateDiff,
  formatLoadValue,
  moveItem,
  parseDecimalLoadInput,
  parsePositiveIntegerRepsInput,
  renumberExercises,
  validateExerciseInput,
  validateTemplateDraftForActivation,
  validateTemplateDraftForSaveAsDraft,
} from '@/domain';
import type { TemplateBuilderDraft, WorkoutTemplateWithStructure } from '@/domain';

describe('Domínio de Exercícios e Modelos', () => {
  it('valida exercício personalizado e rejeita nome inválido', () => {
    const valid = validateExerciseInput({
      name: '  Rosca   Martelo  ',
      muscleGroup: 'Antebraço',
      equipment: 'Corda adaptada',
      loadModality: 'EXTERNAL_UNILATERAL',
      defaultLoadUnit: 'kg',
    });
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.value.name).toBe('Rosca Martelo');
      expect(valid.value.muscleGroup).toBe('Antebraço');
    }

    const invalid = validateExerciseInput({
      name: 'A',
      muscleGroup: 'Peito',
      equipment: 'Barra',
      loadModality: 'EXTERNAL_TOTAL',
    });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.error.code).toBe('ERR-VAL-002');
    }
  });

  it('faz parse seguro de cargas decimais (, ou .) e repetições inteiras positivas', () => {
    const comma = parseDecimalLoadInput('12,50');
    expect(comma.ok).toBe(true);
    if (comma.ok) {
      expect(comma.value).toBe(12.5);
    }

    const zero = parseDecimalLoadInput('0');
    expect(zero.ok).toBe(true);
    if (zero.ok) {
      expect(zero.value).toBe(0);
    }

    expect(parseDecimalLoadInput('-5').ok).toBe(false);
    expect(parseDecimalLoadInput('abc').ok).toBe(false);
    expect(parseDecimalLoadInput('2500').ok).toBe(false);

    const repsOk = parsePositiveIntegerRepsInput('12');
    expect(repsOk.ok).toBe(true);
    if (repsOk.ok) {
      expect(repsOk.value).toBe(12);
    }
    expect(parsePositiveIntegerRepsInput('0').ok).toBe(false);
    expect(parsePositiveIntegerRepsInput('10.5').ok).toBe(false);
    expect(parsePositiveIntegerRepsInput('10,5').ok).toBe(false);
    expect(formatLoadValue(12.5, 'kg')).toBe('12,5 kg');
    expect(formatLoadValue(40, 'lb')).toBe('40 lb');
  });

  it('distingue validação de publicação ACTIVE vs rascunho DRAFT e renumera continuamente', () => {
    const incompleteDraft: TemplateBuilderDraft = {
      title: '',
      notes: null,
      exercises: [
        {
          exerciseId: 'ex-1',
          exerciseNameSnapshot: 'Búlgaro',
          displayOrder: 5,
          notes: null,
          sets: [],
        },
      ],
    };

    expect(validateTemplateDraftForSaveAsDraft(incompleteDraft).valid).toBe(true);

    const activeValidation = validateTemplateDraftForActivation(incompleteDraft);
    expect(activeValidation.valid).toBe(false);
    expect(activeValidation.issues.map((item) => item.code)).toEqual(
      expect.arrayContaining(['ERR-VAL-001', 'ERR-VAL-005']),
    );

    const reordered = renumberExercises(
      moveItem(
        [
          {
            id: 'te-1',
            exerciseId: 'ex-1',
            displayOrder: 1,
            notes: null,
            sets: [
              { id: 's-1', setOrder: 1, initialLoad: 10, initialReps: 12, loadUnit: 'kg' },
              { id: 's-2', setOrder: 2, initialLoad: 12.5, initialReps: 10, loadUnit: 'kg' },
            ],
          },
          {
            id: 'te-2',
            exerciseId: 'ex-2',
            displayOrder: 2,
            notes: null,
            sets: [{ id: 's-3', setOrder: 1, initialLoad: 40, initialReps: 12, loadUnit: 'kg' }],
          },
        ],
        1,
        0,
      ),
    );
    expect(reordered[0]?.id).toBe('te-2');
    expect(reordered[0]?.displayOrder).toBe(1);
    expect(reordered[1]?.displayOrder).toBe(2);
  });

  it('detecta corretamente alterações de título, ordem, quantidade de séries e prescrição no diff de versionamento', () => {
    const now = '2026-12-21T10:00:00.000Z';
    const existing: WorkoutTemplateWithStructure = {
      template: {
        id: 'tpl-1',
        title: 'Treino 1 — Quadríceps',
        structuralVersion: 1,
        status: 'ACTIVE',
        createdFromSessionId: null,
        notes: null,
        createdAt: now,
        updatedAt: now,
        archivedAt: null,
        deletedAt: null,
      },
      exercises: [
        {
          exercise: {
            id: 'te-1',
            templateId: 'tpl-1',
            exerciseId: 'ex-1',
            exerciseNameSnapshot: 'Búlgaro',
            muscleGroupSnapshot: 'Quadríceps',
            equipmentSnapshot: 'Halteres',
            loadModalitySnapshot: 'EXTERNAL_UNILATERAL',
            defaultUnitSnapshot: 'kg',
            displayOrder: 1,
            notes: null,
            createdAt: now,
            updatedAt: now,
            deletedAt: null,
          },
          sets: [
            {
              set: {
                id: 's-1',
                templateExerciseId: 'te-1',
                setOrder: 1,
                initialLoad: 10,
                initialReps: 12,
                loadUnit: 'kg',
                createdAt: now,
                updatedAt: now,
                deletedAt: null,
              },
              latestReference: null,
            },
            {
              set: {
                id: 's-2',
                templateExerciseId: 'te-1',
                setOrder: 2,
                initialLoad: 10,
                initialReps: 10,
                loadUnit: 'kg',
                createdAt: now,
                updatedAt: now,
                deletedAt: null,
              },
              latestReference: null,
            },
          ],
        },
      ],
    };

    // Mudança apenas de carga/prescrição não exige confirmação estrutural nem bump.
    const prescriptionOnly = analyzeTemplateDiff(existing, {
      templateId: 'tpl-1',
      title: 'Treino 1 — Quadríceps',
      notes: null,
      exercises: [
        {
          id: 'te-1',
          exerciseId: 'ex-1',
          displayOrder: 1,
          notes: null,
          sets: [
            { id: 's-1', setOrder: 1, initialLoad: 12.5, initialReps: 12, loadUnit: 'kg' },
            { id: 's-2', setOrder: 2, initialLoad: 10, initialReps: 10, loadUnit: 'kg' },
          ],
        },
      ],
    });
    expect(prescriptionOnly.prescriptionChanged).toBe(true);
    expect(prescriptionOnly.hasStructuralChange).toBe(false);
    expect(prescriptionOnly.requiresVersionIncrement).toBe(false);

    // Mudança de título exige incremento de versão, sem marcar alteração estrutural.
    const titleOnly = analyzeTemplateDiff(existing, {
      templateId: 'tpl-1',
      title: 'Treino 1 — Quadríceps (Foco)',
      notes: null,
      exercises: [
        {
          id: 'te-1',
          exerciseId: 'ex-1',
          displayOrder: 1,
          notes: null,
          sets: [
            { id: 's-1', setOrder: 1, initialLoad: 10, initialReps: 12, loadUnit: 'kg' },
            { id: 's-2', setOrder: 2, initialLoad: 10, initialReps: 10, loadUnit: 'kg' },
          ],
        },
      ],
    });
    expect(titleOnly.titleChanged).toBe(true);
    expect(titleOnly.hasStructuralChange).toBe(false);
    expect(titleOnly.requiresVersionIncrement).toBe(true);

    // Reordenar séries e adicionar nova série exige confirmação e incrementa versão.
    const structural = analyzeTemplateDiff(existing, {
      templateId: 'tpl-1',
      title: 'Treino 1 — Quadríceps',
      notes: null,
      exercises: [
        {
          id: 'te-1',
          exerciseId: 'ex-1',
          displayOrder: 1,
          notes: null,
          sets: [
            { id: 's-2', setOrder: 1, initialLoad: 10, initialReps: 10, loadUnit: 'kg' },
            { id: 's-1', setOrder: 2, initialLoad: 10, initialReps: 12, loadUnit: 'kg' },
            { setOrder: 3, initialLoad: 15, initialReps: 8, loadUnit: 'kg' },
          ],
        },
      ],
    });
    expect(structural.setsReordered).toBe(true);
    expect(structural.setsAdded).toBe(1);
    expect(structural.hasStructuralChange).toBe(true);
    expect(structural.requiresVersionIncrement).toBe(true);
    expect(structural.keptTemplateSetIds).toEqual(['s-1', 's-2']);
  });
});
