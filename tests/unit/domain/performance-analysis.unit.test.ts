import {
  LB_TO_KG,
  buildExerciseChartSeries,
  calculatePersonalRecords,
  comparePeriods,
  compareTwoSessions,
  computeSvgChartGeometry,
  convertLoadUnit,
  createDefaultProgressionSettings,
  estimateEpley1RM,
  evaluateExerciseProgression,
  filterRecordsByPeriod,
  normalizeSessionMetrics,
} from '@/domain';
import type { ExerciseSessionRecord, LoadUnit } from '@/domain';

function makeSession(params: {
  id: string;
  date: string;
  sets: readonly { load: number; reps: number; unit?: LoadUnit }[];
  title?: string;
  creationType?: 'FREE' | 'TEMPLATE_BASED';
}): ExerciseSessionRecord {
  const completedAt = `${params.date}T12:00:00.000Z`;
  return {
    sessionId: params.id,
    sessionDate: params.date,
    completedAt,
    workoutTitleSnapshot: params.title ?? 'Treino de teste',
    creationType: params.creationType ?? 'TEMPLATE_BASED',
    sourceTemplateId: params.creationType === 'FREE' ? null : 'tpl-1',
    sets: params.sets.map((s, idx) => ({
      sessionSetId: `${params.id}-s-${idx + 1}`,
      setNumber: idx + 1,
      executedLoad: s.load,
      executedReps: s.reps,
      loadUnit: s.unit ?? 'kg',
      completedAt,
    })),
  };
}

describe('Análise de Desempenho e Algoritmo de Progressão (Domínio puro)', () => {
  const baseSettings = createDefaultProgressionSettings('ex-1', 'kg', '2026-12-01T00:00:00.000Z');

  it('retorna INSUFFICIENT_DATA quando há 0, 1 ou 2 sessões comparáveis', () => {
    const r0 = evaluateExerciseProgression({
      exerciseId: 'ex-1',
      records: [],
      settings: baseSettings,
    });
    expect(r0.status).toBe('INSUFFICIENT_DATA');
    expect(r0.statusLabel).toBe('Dados insuficientes');
    expect(r0.suggestedLoad).toBeNull();
    expect(r0.estimatedPercentage).toBeNull();

    const r2 = evaluateExerciseProgression({
      exerciseId: 'ex-1',
      records: [
        makeSession({
          id: 's1',
          date: '2026-12-01',
          sets: [
            { load: 50, reps: 12 },
            { load: 50, reps: 12 },
          ],
        }),
        makeSession({
          id: 's2',
          date: '2026-12-08',
          sets: [
            { load: 50, reps: 12 },
            { load: 50, reps: 12 },
          ],
        }),
      ],
      settings: baseSettings,
    });
    expect(r2.status).toBe('INSUFFICIENT_DATA');
    expect(r2.sessionsConsideredCount).toBe(2);
    expect(r2.confidence).toBe('LOW');
    expect(r2.reason).toContain('Faltam 1');
  });

  it('sugere INCREASE após 2 sessões consecutivas atingindo o limite superior em todas as séries', () => {
    const result = evaluateExerciseProgression({
      exerciseId: 'ex-1',
      records: [
        makeSession({
          id: 's1',
          date: '2026-12-01',
          sets: [
            { load: 50, reps: 10 },
            { load: 50, reps: 9 },
          ],
        }),
        makeSession({
          id: 's2',
          date: '2026-12-08',
          sets: [
            { load: 50, reps: 12 },
            { load: 50, reps: 12 },
          ],
        }),
        makeSession({
          id: 's3',
          date: '2026-12-15',
          sets: [
            { load: 50, reps: 12 },
            { load: 50, reps: 13 },
          ],
        }),
      ],
      settings: baseSettings,
    });

    expect(result.status).toBe('INCREASE');
    expect(result.statusLabel).toBe('Aumentar');
    expect(result.currentLoad).toBe(50);
    expect(result.suggestedIncrement).toBe(2.5);
    expect(result.suggestedLoad).toBe(52.5);
    expect(result.estimatedPercentage).toBe(5);
    expect(result.sessionsConsideredCount).toBe(3);
    expect(result.disclaimerText).toContain('Não constitui garantia');
  });

  it('sugere MAINTAIN quando apenas 1 sessão atingiu o teto ou 1 série ficou abaixo do teto', () => {
    const oneSessionOnly = evaluateExerciseProgression({
      exerciseId: 'ex-1',
      records: [
        makeSession({
          id: 's1',
          date: '2026-12-01',
          sets: [
            { load: 40, reps: 10 },
            { load: 40, reps: 10 },
          ],
        }),
        makeSession({
          id: 's2',
          date: '2026-12-08',
          sets: [
            { load: 40, reps: 12 },
            { load: 40, reps: 11 }, // não atingiu 12 em todas as séries
          ],
        }),
        makeSession({
          id: 's3',
          date: '2026-12-15',
          sets: [
            { load: 40, reps: 12 },
            { load: 40, reps: 12 },
          ],
        }),
      ],
      settings: baseSettings,
    });

    expect(oneSessionOnly.status).toBe('MAINTAIN');
    expect(oneSessionOnly.statusLabel).toBe('Manter');
    expect(oneSessionOnly.suggestedLoad).toBe(40);
    expect(oneSessionOnly.suggestedIncrement).toBe(0);
    expect(oneSessionOnly.estimatedPercentage).toBe(0);
  });

  it('sugere REEVALUATE quando há dificuldade recorrente em atingir o limite inferior', () => {
    const result = evaluateExerciseProgression({
      exerciseId: 'ex-1',
      records: [
        makeSession({
          id: 's1',
          date: '2026-12-01',
          sets: [
            { load: 60, reps: 8 },
            { load: 60, reps: 8 },
          ],
        }),
        makeSession({
          id: 's2',
          date: '2026-12-08',
          sets: [
            { load: 60, reps: 6 },
            { load: 60, reps: 5 },
          ],
        }),
        makeSession({
          id: 's3',
          date: '2026-12-15',
          sets: [
            { load: 60, reps: 7 },
            { load: 60, reps: 5 },
          ],
        }),
      ],
      settings: baseSettings,
    });

    expect(result.status).toBe('REEVALUATE');
    expect(result.statusLabel).toBe('Reavaliar');
    expect(result.currentLoad).toBe(60);
    expect(result.suggestedLoad).toBe(57.5);
    expect(result.estimatedPercentage).toBe(-4.2);
  });

  it('não exibe porcentagem enganosa quando carga atual é zero (peso corporal)', () => {
    const result = evaluateExerciseProgression({
      exerciseId: 'ex-bw',
      records: [
        makeSession({ id: 's1', date: '2026-12-01', sets: [{ load: 0, reps: 10 }] }),
        makeSession({ id: 's2', date: '2026-12-08', sets: [{ load: 0, reps: 12 }] }),
        makeSession({ id: 's3', date: '2026-12-15', sets: [{ load: 0, reps: 12 }] }),
      ],
      settings: baseSettings,
    });

    expect(result.status).toBe('INCREASE');
    expect(result.currentLoad).toBe(0);
    expect(result.suggestedLoad).toBe(2.5);
    expect(result.estimatedPercentage).toBeNull();
    expect(Number.isNaN(result.estimatedPercentage)).toBe(false);
    expect(result.calculationsExplanation.join(' ')).toContain('não se aplica');
  });

  it('trata unidades mistas (kg/lb) com conversão precisa ou filtragem estrita', () => {
    const records = [
      makeSession({ id: 's1', date: '2026-12-01', sets: [{ load: 100, reps: 12, unit: 'lb' }] }),
      makeSession({ id: 's2', date: '2026-12-08', sets: [{ load: 50, reps: 12, unit: 'kg' }] }),
      makeSession({ id: 's3', date: '2026-12-15', sets: [{ load: 50, reps: 12, unit: 'kg' }] }),
    ];

    expect(convertLoadUnit(100, 'lb', 'kg')).toBe(Math.round(100 * LB_TO_KG * 100) / 100);

    const converted = evaluateExerciseProgression({
      exerciseId: 'ex-1',
      records,
      settings: baseSettings,
      unitMode: 'CONVERT_TO_DEFAULT',
    });
    expect(converted.hasMixedUnits).toBe(true);
    expect(converted.convertedFromMixedUnits).toBe(true);
    expect(converted.sessionsConsideredCount).toBe(3);
    expect(converted.status).toBe('INCREASE');

    const filtered = evaluateExerciseProgression({
      exerciseId: 'ex-1',
      records,
      settings: baseSettings,
      unitMode: 'FILTER_DEFAULT_ONLY',
    });
    expect(filtered.hasMixedUnits).toBe(true);
    expect(filtered.excludedDifferentUnitSessionCount).toBe(1);
    expect(filtered.sessionsConsideredCount).toBe(2);
    expect(filtered.status).toBe('INSUFFICIENT_DATA');
  });

  it('calcula 1RM Epley apenas para 1..12 reps e marca >12 reps como não aplicável', () => {
    expect(estimateEpley1RM(100, 1).value).toBe(100);
    expect(estimateEpley1RM(100, 10).value).toBe(133.33);
    expect(estimateEpley1RM(50, 15).value).toBeNull();
    expect(estimateEpley1RM(50, 15).label).toBe('Não aplicável (>12 reps)');
    expect(estimateEpley1RM(0, 10).value).toBeNull();
  });

  it('respeita filtros de período, PRs, comparações e geometria SVG (0, 1, N e constante)', () => {
    const records = [
      makeSession({ id: 's-old', date: '2026-01-10', sets: [{ load: 30, reps: 15 }] }),
      makeSession({ id: 's-90', date: '2026-10-15', sets: [{ load: 40, reps: 10 }] }),
      makeSession({ id: 's-30a', date: '2026-12-01', sets: [{ load: 50, reps: 10 }] }),
      makeSession({ id: 's-30b', date: '2026-12-20', sets: [{ load: 55, reps: 8 }] }),
    ];

    expect(filterRecordsByPeriod(records, '30d', '2026-12-21')).toHaveLength(2);
    expect(filterRecordsByPeriod(records, '90d', '2026-12-21')).toHaveLength(3);
    expect(filterRecordsByPeriod(records, '180d', '2026-12-21')).toHaveLength(3);
    expect(filterRecordsByPeriod(records, 'ALL', '2026-12-21')).toHaveLength(4);

    const normalized = records.map((r) => normalizeSessionMetrics(r, 'kg'));
    const prs = calculatePersonalRecords(normalized, 'kg');
    expect(prs.bestLoad?.value).toBe(55);
    expect(prs.bestSessionVolume?.value).toBe(500);
    expect(prs.bestEpley1RM.value).toBe(69.67);

    const comp = compareTwoSessions(normalized[2]!, normalized[3]!, 'kg');
    expect(comp.maxLoadDelta.absoluteDelta).toBe(5);
    expect(comp.maxLoadDelta.percentageDelta).toBe(10);
    expect(comp.totalVolumeDelta.absoluteDelta).toBe(-60);

    const periodComp = comparePeriods(normalized, '30d', '2026-12-21', 'kg');
    expect(periodComp?.current.sessionCount).toBe(2);
    expect(periodComp?.previous.sessionCount).toBe(0);
    expect(periodComp?.volumeDelta.percentageDelta).toBeNull();

    const series = buildExerciseChartSeries(normalized, 'kg');
    expect(series.bestLoadProgression.map((p) => p.value)).toEqual([30, 40, 50, 55]);

    expect(computeSvgChartGeometry([], 300, 180).points).toHaveLength(0);
    expect(computeSvgChartGeometry([series.loadEvolution[0]!], 300, 180).points).toHaveLength(1);
    const flatGeometry = computeSvgChartGeometry(
      [
        { sessionId: 'a', sessionDate: '2026-12-01', label: '01/12', value: 40 },
        { sessionId: 'b', sessionDate: '2026-12-02', label: '02/12', value: 40 },
      ],
      300,
      180,
    );
    expect(flatGeometry.points).toHaveLength(2);
    expect(Number.isFinite(flatGeometry.points[0]!.y)).toBe(true);
  });

  it('muda suggestionSignature quando configuração alvo muda (reativando sugestão ignorada)', () => {
    const records = [
      makeSession({ id: 's1', date: '2026-12-01', sets: [{ load: 50, reps: 12 }] }),
      makeSession({ id: 's2', date: '2026-12-08', sets: [{ load: 50, reps: 12 }] }),
      makeSession({ id: 's3', date: '2026-12-15', sets: [{ load: 50, reps: 12 }] }),
    ];
    const first = evaluateExerciseProgression({
      exerciseId: 'ex-1',
      records,
      settings: baseSettings,
    });
    const dismissed = evaluateExerciseProgression({
      exerciseId: 'ex-1',
      records,
      settings: {
        ...baseSettings,
        dismissedSuggestionSignature: first.suggestionSignature,
      },
    });
    expect(dismissed.isDismissed).toBe(true);

    const changedConfig = evaluateExerciseProgression({
      exerciseId: 'ex-1',
      records,
      settings: {
        ...baseSettings,
        targetRepsMax: 15,
        dismissedSuggestionSignature: first.suggestionSignature,
      },
    });
    expect(changedConfig.suggestionSignature).not.toBe(first.suggestionSignature);
    expect(changedConfig.isDismissed).toBe(false);
    expect(changedConfig.status).toBe('MAINTAIN');
  });
});
