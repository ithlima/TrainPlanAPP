import {
  buildDefaultFreeSessionTitle,
  calculateSessionMetrics,
  resolveSessionDateAndTime,
  validateCheckInReadiness,
} from '@/domain';
import type { SessionExerciseView, SessionSet } from '@/domain';

function makeSet(overrides: Partial<SessionSet>): SessionSet {
  const now = '2026-12-21T10:00:00.000Z';
  return {
    id: overrides.id ?? 's-1',
    sessionExerciseId: overrides.sessionExerciseId ?? 'se-1',
    setNumber: overrides.setNumber ?? 1,
    plannedLoad: overrides.plannedLoad ?? 20,
    plannedReps: overrides.plannedReps ?? 12,
    plannedSource: overrides.plannedSource ?? 'INITIAL_PRESCRIPTION',
    executedLoad: overrides.executedLoad ?? null,
    executedReps: overrides.executedReps ?? null,
    loadUnit: overrides.loadUnit ?? 'kg',
    sourceTemplateSetId: overrides.sourceTemplateSetId ?? null,
    completionStatus: overrides.completionStatus ?? 'PENDING',
    completedAt: overrides.completedAt ?? null,
    notes: null,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
}

describe('Regras puras de sessões e Check-in', () => {
  it('gera título padrão em pt-BR e extrai data/hora civil local', () => {
    expect(buildDefaultFreeSessionTitle('2026-12-21')).toBe('Treino avulso — 21/12/2026');
    const dt = resolveSessionDateAndTime('2026-12-21T15:30:45.000Z');
    expect(dt.sessionDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(dt.localStartTime).toMatch(/^\d{2}:\d{2}:\d{2}$/);
    expect(dt.startedAt).toBe('2026-12-21T15:30:45.000Z');
  });

  it('calcula volume por unidade em centésimos somando somente séries COMPLETED', () => {
    const now = '2026-12-21T10:00:00.000Z';
    const exercises: SessionExerciseView[] = [
      {
        exercise: {
          id: 'se-1',
          sessionId: 'ws-1',
          exerciseId: 'ex-1',
          sourceTemplateExerciseId: null,
          exerciseNameSnapshot: 'Supino reto',
          muscleGroupSnapshot: 'Peito',
          equipmentSnapshot: 'Barra',
          loadModalitySnapshot: 'EXTERNAL_TOTAL',
          displayOrder: 1,
          notes: null,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        },
        sets: [
          {
            set: makeSet({
              id: 's-1',
              executedLoad: 22.5,
              executedReps: 12,
              completionStatus: 'COMPLETED',
              completedAt: now,
            }),
            initialPrescription: null,
            previousReference: null,
            isExtraSet: false,
          },
          {
            set: makeSet({
              id: 's-2',
              setNumber: 2,
              executedLoad: 100,
              executedReps: 10,
              completionStatus: 'PENDING',
            }),
            initialPrescription: null,
            previousReference: null,
            isExtraSet: false,
          },
          {
            set: makeSet({
              id: 's-3',
              setNumber: 3,
              loadUnit: 'lb',
              executedLoad: 50,
              executedReps: 10,
              completionStatus: 'COMPLETED',
              completedAt: now,
            }),
            initialPrescription: null,
            previousReference: null,
            isExtraSet: false,
          },
        ],
      },
    ];

    const metrics = calculateSessionMetrics(exercises);
    expect(metrics.completedSetsCount).toBe(2);
    expect(metrics.pendingSetsCount).toBe(1);
    expect(metrics.totalSetsCount).toBe(3);
    expect(metrics.volumeByUnit).toEqual({ kg: 270, lb: 500 });
  });

  it('valida prontidão de Check-in (ERR-DOM-004 e ERR-DOM-005)', () => {
    const emptyRes = validateCheckInReadiness([]);
    expect(emptyRes.ok).toBe(false);
    if (!emptyRes.ok) {
      expect(emptyRes.error.code).toBe('ERR-DOM-004');
    }

    const pendingSet = makeSet({ completionStatus: 'PENDING' });
    const needDecision = validateCheckInReadiness([pendingSet]);
    expect(needDecision.ok).toBe(false);
    if (!needDecision.ok) {
      expect(needDecision.error.code).toBe('ERR-DOM-005');
    }

    expect(validateCheckInReadiness([pendingSet], 'MARK_ALL_COMPLETED').ok).toBe(true);
    const skipOnly = validateCheckInReadiness([pendingSet], 'SKIP_PENDING');
    expect(skipOnly.ok).toBe(false);
    if (!skipOnly.ok) {
      expect(skipOnly.error.code).toBe('ERR-DOM-004');
    }
  });
});
