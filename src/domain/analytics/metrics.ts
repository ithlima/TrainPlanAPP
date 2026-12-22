/**
 * Métricas puras de evolução, PRs, comparações e geometria SVG (MOD-08).
 * Consome exclusivamente registros reais de sessões `COMPLETED`.
 */
import { addDaysCivil } from '../calendar/dates';
import type { LoadUnit } from '../entities/types';

import type {
  AnalyticsPeriod,
  ChartDataPoint,
  EpleyOneRepMaxResult,
  ExerciseChartSeries,
  ExercisePersonalRecords,
  ExerciseSessionRecord,
  MetricDelta,
  NormalizedSessionMetrics,
  PeriodAggregateMetrics,
  PeriodComparisonSummary,
  SessionComparisonSummary,
  SvgChartGeometry,
  SvgPoint,
} from './types';
import { convertLoadUnit, round1, round2 } from './units';

function formatShortDate(civilDate: string): string {
  const parts = civilDate.split('-');
  const day = parts[2] ?? '01';
  const month = parts[1] ?? '01';
  return `${day}/${month}`;
}

export function getPeriodWindowDays(period: AnalyticsPeriod): number | null {
  switch (period) {
    case '30d':
      return 30;
    case '90d':
      return 90;
    case '180d':
      return 180;
    case 'ALL':
      return null;
  }
}

export function filterRecordsByPeriod(
  records: readonly ExerciseSessionRecord[],
  period: AnalyticsPeriod,
  referenceDate: string,
): ExerciseSessionRecord[] {
  const windowDays = getPeriodWindowDays(period);
  if (windowDays === null) {
    return [...records];
  }
  const startDate = addDaysCivil(referenceDate, -(windowDays - 1));
  return records.filter(
    (record) => record.sessionDate >= startDate && record.sessionDate <= referenceDate,
  );
}

/**
 * Estimativa 1RM pela fórmula de Epley.
 * Válida somente para `load > 0` e `1 <= reps <= 12`.
 */
export function estimateEpley1RM(load: number, reps: number): EpleyOneRepMaxResult {
  if (!Number.isFinite(load) || load <= 0) {
    return {
      value: null,
      label: 'Não aplicável (carga zero)',
      load: null,
      reps: null,
    };
  }
  if (!Number.isInteger(reps) || reps < 1 || reps > 12) {
    return {
      value: null,
      label: 'Não aplicável (>12 reps)',
      load: null,
      reps: null,
    };
  }
  if (reps === 1) {
    const val = round2(load);
    return {
      value: val,
      label: `${val} (1 rep)`,
      load: round2(load),
      reps,
    };
  }
  const estimated = round2(load * (1 + reps / 30));
  return {
    value: estimated,
    label: `${estimated} (Epley: ${round2(load)} × ${reps})`,
    load: round2(load),
    reps,
  };
}

export function normalizeSessionMetrics(
  record: ExerciseSessionRecord,
  targetUnit: LoadUnit,
): NormalizedSessionMetrics {
  let maxLoad = 0;
  let loadSum = 0;
  let totalReps = 0;
  let totalVolume = 0;
  let convertedFromMixedUnits = false;
  let bestEpley: EpleyOneRepMaxResult = {
    value: null,
    label: 'Não aplicável',
    load: null,
    reps: null,
  };

  const normalizedSets = record.sets
    .slice()
    .sort((a, b) => a.setNumber - b.setNumber)
    .map((set) => {
      if (set.loadUnit !== targetUnit) {
        convertedFromMixedUnits = true;
      }
      const load = convertLoadUnit(set.executedLoad, set.loadUnit, targetUnit);
      const reps = set.executedReps;
      if (load > maxLoad) {
        maxLoad = load;
      }
      loadSum += load;
      totalReps += reps;
      totalVolume += load * reps;

      const candidateEpley = estimateEpley1RM(load, reps);
      if (
        candidateEpley.value !== null &&
        (bestEpley.value === null || candidateEpley.value > bestEpley.value)
      ) {
        bestEpley = candidateEpley;
      }

      return {
        setNumber: set.setNumber,
        load,
        reps,
        originalLoad: set.executedLoad,
        originalUnit: set.loadUnit,
      };
    });

  const count = normalizedSets.length;

  return {
    sessionId: record.sessionId,
    sessionDate: record.sessionDate,
    completedAt: record.completedAt,
    workoutTitleSnapshot: record.workoutTitleSnapshot,
    creationType: record.creationType,
    sourceTemplateId: record.sourceTemplateId,
    unit: targetUnit,
    maxLoad: round2(maxLoad),
    avgLoad: count > 0 ? round2(loadSum / count) : 0,
    totalReps,
    avgReps: count > 0 ? round1(totalReps / count) : 0,
    totalVolume: round2(totalVolume),
    completedSetCount: count,
    convertedFromMixedUnits,
    bestEpley1RM: bestEpley,
    normalizedSets,
  };
}

export function sortSessionsChronologically(
  sessions: readonly NormalizedSessionMetrics[],
): NormalizedSessionMetrics[] {
  return [...sessions].sort(
    (a, b) =>
      a.sessionDate.localeCompare(b.sessionDate) || a.completedAt.localeCompare(b.completedAt),
  );
}

export function calculatePersonalRecords(
  sessions: readonly NormalizedSessionMetrics[],
  targetUnit: LoadUnit,
): ExercisePersonalRecords {
  let bestLoad: ExercisePersonalRecords['bestLoad'] = null;
  let bestSessionVolume: ExercisePersonalRecords['bestSessionVolume'] = null;
  let bestEpleyValue: number | null = null;
  let bestEpleyLabel = 'Não aplicável';
  let bestEpleyDate: string | null = null;
  let bestEpleySessionId: string | null = null;
  let sawHighRepOnly = false;
  let sawZeroLoadOnly = false;

  for (const session of sessions) {
    if (session.completedSetCount === 0) {
      continue;
    }

    for (const set of session.normalizedSets) {
      if (set.load === 0) {
        sawZeroLoadOnly = true;
      } else if (set.reps > 12) {
        sawHighRepOnly = true;
      }
      if (
        bestLoad === null ||
        set.load > bestLoad.value ||
        (set.load === bestLoad.value && set.reps > bestLoad.repsAtBestLoad)
      ) {
        bestLoad = {
          value: set.load,
          sessionDate: session.sessionDate,
          sessionId: session.sessionId,
          repsAtBestLoad: set.reps,
        };
      }
    }

    if (bestSessionVolume === null || session.totalVolume > bestSessionVolume.value) {
      bestSessionVolume = {
        value: session.totalVolume,
        sessionDate: session.sessionDate,
        sessionId: session.sessionId,
      };
    }

    if (
      session.bestEpley1RM.value !== null &&
      (bestEpleyValue === null || session.bestEpley1RM.value > bestEpleyValue)
    ) {
      bestEpleyValue = session.bestEpley1RM.value;
      bestEpleyLabel = session.bestEpley1RM.label;
      bestEpleyDate = session.sessionDate;
      bestEpleySessionId = session.sessionId;
    }
  }

  if (bestEpleyValue === null && sessions.length > 0) {
    if (sawHighRepOnly) {
      bestEpleyLabel = 'Não aplicável (>12 reps)';
    } else if (sawZeroLoadOnly) {
      bestEpleyLabel = 'Não aplicável (carga zero)';
    }
  }

  return {
    unit: targetUnit,
    bestLoad,
    bestSessionVolume,
    bestEpley1RM: {
      value: bestEpleyValue,
      label: bestEpleyLabel,
      sessionDate: bestEpleyDate,
      sessionId: bestEpleySessionId,
    },
  };
}

export function buildMetricDelta(previous: number, current: number): MetricDelta {
  const absoluteDelta = round2(current - previous);
  const percentageDelta = previous > 0 ? round1(((current - previous) / previous) * 100) : null;
  return {
    previous: round2(previous),
    current: round2(current),
    absoluteDelta,
    percentageDelta,
  };
}

export function compareTwoSessions(
  older: NormalizedSessionMetrics,
  newer: NormalizedSessionMetrics,
  targetUnit: LoadUnit,
): SessionComparisonSummary {
  return {
    unit: targetUnit,
    olderSession: older,
    newerSession: newer,
    maxLoadDelta: buildMetricDelta(older.maxLoad, newer.maxLoad),
    avgLoadDelta: buildMetricDelta(older.avgLoad, newer.avgLoad),
    totalRepsDelta: buildMetricDelta(older.totalReps, newer.totalReps),
    totalVolumeDelta: buildMetricDelta(older.totalVolume, newer.totalVolume),
  };
}

function aggregatePeriod(sessions: readonly NormalizedSessionMetrics[]): PeriodAggregateMetrics {
  const sessionCount = sessions.length;
  if (sessionCount === 0) {
    return {
      sessionCount: 0,
      totalVolume: 0,
      avgSessionVolume: 0,
      maxLoad: 0,
      avgRepsPerSet: 0,
    };
  }
  let totalVolume = 0;
  let maxLoad = 0;
  let totalReps = 0;
  let totalSets = 0;

  for (const session of sessions) {
    totalVolume += session.totalVolume;
    if (session.maxLoad > maxLoad) {
      maxLoad = session.maxLoad;
    }
    totalReps += session.totalReps;
    totalSets += session.completedSetCount;
  }

  return {
    sessionCount,
    totalVolume: round2(totalVolume),
    avgSessionVolume: round2(totalVolume / sessionCount),
    maxLoad: round2(maxLoad),
    avgRepsPerSet: totalSets > 0 ? round1(totalReps / totalSets) : 0,
  };
}

export function comparePeriods(
  allNormalizedChronological: readonly NormalizedSessionMetrics[],
  period: AnalyticsPeriod,
  referenceDate: string,
  targetUnit: LoadUnit,
): PeriodComparisonSummary | null {
  const windowDays = getPeriodWindowDays(period);

  if (windowDays === null) {
    if (allNormalizedChronological.length < 2) {
      return null;
    }
    const splitIndex = Math.floor(allNormalizedChronological.length / 2);
    const previousSessions = allNormalizedChronological.slice(0, splitIndex);
    const currentSessions = allNormalizedChronological.slice(splitIndex);
    const previous = aggregatePeriod(previousSessions);
    const current = aggregatePeriod(currentSessions);

    return {
      unit: targetUnit,
      currentRangeLabel: 'Metade recente',
      previousRangeLabel: 'Metade anterior',
      current,
      previous,
      volumeDelta: buildMetricDelta(previous.totalVolume, current.totalVolume),
      maxLoadDelta: buildMetricDelta(previous.maxLoad, current.maxLoad),
      sessionCountDelta: buildMetricDelta(previous.sessionCount, current.sessionCount),
    };
  }

  const currentStart = addDaysCivil(referenceDate, -(windowDays - 1));
  const previousEnd = addDaysCivil(currentStart, -1);
  const previousStart = addDaysCivil(previousEnd, -(windowDays - 1));

  const currentSessions = allNormalizedChronological.filter(
    (s) => s.sessionDate >= currentStart && s.sessionDate <= referenceDate,
  );
  const previousSessions = allNormalizedChronological.filter(
    (s) => s.sessionDate >= previousStart && s.sessionDate <= previousEnd,
  );

  const current = aggregatePeriod(currentSessions);
  const previous = aggregatePeriod(previousSessions);

  return {
    unit: targetUnit,
    currentRangeLabel: `Últimos ${windowDays} dias`,
    previousRangeLabel: `${windowDays} dias anteriores`,
    current,
    previous,
    volumeDelta: buildMetricDelta(previous.totalVolume, current.totalVolume),
    maxLoadDelta: buildMetricDelta(previous.maxLoad, current.maxLoad),
    sessionCountDelta: buildMetricDelta(previous.sessionCount, current.sessionCount),
  };
}

export function buildExerciseChartSeries(
  chronologicalSessions: readonly NormalizedSessionMetrics[],
  targetUnit: LoadUnit,
): ExerciseChartSeries {
  const loadEvolution: ChartDataPoint[] = [];
  const repsEvolution: ChartDataPoint[] = [];
  const volumeEvolution: ChartDataPoint[] = [];
  const bestLoadProgression: ChartDataPoint[] = [];
  let runningBestLoad = 0;

  for (const session of chronologicalSessions) {
    const label = formatShortDate(session.sessionDate);
    if (session.maxLoad > runningBestLoad) {
      runningBestLoad = session.maxLoad;
    }

    loadEvolution.push({
      sessionId: session.sessionId,
      sessionDate: session.sessionDate,
      label,
      value: session.maxLoad,
    });
    repsEvolution.push({
      sessionId: session.sessionId,
      sessionDate: session.sessionDate,
      label,
      value: session.totalReps,
    });
    volumeEvolution.push({
      sessionId: session.sessionId,
      sessionDate: session.sessionDate,
      label,
      value: session.totalVolume,
    });
    bestLoadProgression.push({
      sessionId: session.sessionId,
      sessionDate: session.sessionDate,
      label,
      value: round2(runningBestLoad),
    });
  }

  return {
    unit: targetUnit,
    loadEvolution,
    repsEvolution,
    volumeEvolution,
    bestLoadProgression,
  };
}

export interface SvgChartPadding {
  readonly left?: number;
  readonly right?: number;
  readonly top?: number;
  readonly bottom?: number;
}

/**
 * Converte pontos de dados em coordenadas SVG determinísticas.
 * Trata corretamente 0 pontos, 1 ponto e séries constantes (`min === max`).
 */
export function computeSvgChartGeometry(
  dataPoints: readonly ChartDataPoint[],
  width: number,
  height: number,
  padding: SvgChartPadding = {},
): SvgChartGeometry {
  const paddingLeft = padding.left ?? 44;
  const paddingRight = padding.right ?? 16;
  const paddingTop = padding.top ?? 16;
  const paddingBottom = padding.bottom ?? 28;

  const plotWidth = Math.max(1, width - paddingLeft - paddingRight);
  const plotHeight = Math.max(1, height - paddingTop - paddingBottom);

  if (dataPoints.length === 0) {
    return {
      width,
      height,
      paddingLeft,
      paddingRight,
      paddingTop,
      paddingBottom,
      minValue: 0,
      maxValue: 0,
      points: [],
      polylinePoints: '',
      gridLines: [],
    };
  }

  let minVal = dataPoints[0]?.value ?? 0;
  let maxVal = dataPoints[0]?.value ?? 0;
  for (const pt of dataPoints) {
    if (pt.value < minVal) {
      minVal = pt.value;
    }
    if (pt.value > maxVal) {
      maxVal = pt.value;
    }
  }

  const isFlat = minVal === maxVal;
  const effectiveMin = isFlat ? Math.max(0, minVal - 1) : minVal;
  const effectiveMax = isFlat ? maxVal + 1 : maxVal;
  const span = Math.max(0.0001, effectiveMax - effectiveMin);

  const count = dataPoints.length;
  const points: SvgPoint[] = dataPoints.map((pt, index) => {
    const x =
      count === 1 ? paddingLeft + plotWidth / 2 : paddingLeft + (index / (count - 1)) * plotWidth;
    const ratio = (pt.value - effectiveMin) / span;
    const y = paddingTop + plotHeight - ratio * plotHeight;
    return {
      x: round2(x),
      y: round2(y),
      value: pt.value,
      label: pt.label,
      sessionDate: pt.sessionDate,
    };
  });

  const polylinePoints = points.map((pt) => `${pt.x},${pt.y}`).join(' ');

  const gridValues = [effectiveMin, (effectiveMin + effectiveMax) / 2, effectiveMax];
  const gridLines = gridValues.map((value) => {
    const ratio = (value - effectiveMin) / span;
    return {
      y: round2(paddingTop + plotHeight - ratio * plotHeight),
      value: round1(value),
    };
  });

  return {
    width,
    height,
    paddingLeft,
    paddingRight,
    paddingTop,
    paddingBottom,
    minValue: round2(effectiveMin),
    maxValue: round2(effectiveMax),
    points,
    polylinePoints,
    gridLines,
  };
}
