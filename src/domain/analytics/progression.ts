/**
 * Algoritmo local, determinístico e testável de análise de progressão (MOD-08).
 *
 * Regras:
 * 1. Mínimo de 3 sessões comparáveis concluídas para apresentar tendência.
 * 2. Sugere AUMENTAR quando as 2 sessões comparáveis consecutivas mais recentes atingiram
 *    o limite superior da faixa alvo em TODAS as séries válidas.
 * 3. Sugere REAVALIAR quando há dificuldade recorrente em atingir o limite inferior da faixa.
 * 4. Sugere MANTER quando o desempenho está consistente, sem cumprir ainda aumento nem queda.
 * 5. Nunca altera cargas ou fichas automaticamente; apenas apresenta estimativa explicável.
 * 6. Porcentagem de incremento = (incrementoSugerido / cargaAtual) * 100; se cargaAtual === 0,
 *    retorna `null` (nunca Infinity/NaN).
 */
import { createAppError } from '../errors/codes';
import type { ExerciseProgressionSettings, LoadUnit } from '../entities/types';

import { normalizeSessionMetrics, sortSessionsChronologically } from './metrics';
import { CONFIDENCE_LEVEL_LABELS, PROGRESSION_STATUS_LABELS } from './types';
import type {
  AnalyticsUnitMode,
  ConfidenceLevel,
  ExerciseSessionRecord,
  NormalizedSessionMetrics,
  ProgressionAnalysisResult,
  ProgressionSessionEvidence,
  ProgressionStatus,
  UpdateProgressionSettingsInput,
} from './types';
import { detectUnitsInRecords, round1, round2 } from './units';

export const DEFAULT_TARGET_REPS_MIN = 8;
export const DEFAULT_TARGET_REPS_MAX = 12;
export const DEFAULT_INCREMENT_KG = 2.5;
export const DEFAULT_INCREMENT_LB = 5;
export const MIN_COMPARABLE_SESSIONS = 3;

export const PROGRESSION_DISCLAIMER =
  'Estimativa baseada no histórico registrado. Não constitui garantia de desempenho futuro e não altera cargas ou modelos automaticamente.';

export function createDefaultProgressionSettings(
  exerciseId: string,
  defaultLoadUnit: LoadUnit,
  timestamp: string,
): ExerciseProgressionSettings {
  return {
    exerciseId,
    targetRepsMin: DEFAULT_TARGET_REPS_MIN,
    targetRepsMax: DEFAULT_TARGET_REPS_MAX,
    weightIncrement: defaultLoadUnit === 'lb' ? DEFAULT_INCREMENT_LB : DEFAULT_INCREMENT_KG,
    loadUnit: defaultLoadUnit,
    dismissedSuggestionSignature: null,
    dismissedAt: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function validateProgressionSettingsInput(
  input: UpdateProgressionSettingsInput,
): UpdateProgressionSettingsInput {
  if (
    !Number.isInteger(input.targetRepsMin) ||
    input.targetRepsMin < 1 ||
    input.targetRepsMin > 999
  ) {
    throw createAppError('ERR-VAL-003', 'limite inferior da faixa alvo deve ser entre 1 e 999');
  }
  if (
    !Number.isInteger(input.targetRepsMax) ||
    input.targetRepsMax < input.targetRepsMin ||
    input.targetRepsMax > 999
  ) {
    throw createAppError(
      'ERR-VAL-003',
      'limite superior deve ser inteiro >= limite inferior e <= 999',
    );
  }
  if (
    typeof input.weightIncrement !== 'number' ||
    !Number.isFinite(input.weightIncrement) ||
    input.weightIncrement <= 0 ||
    input.weightIncrement > 100
  ) {
    throw createAppError('ERR-VAL-004', 'incremento deve ser maior que 0 e até 100');
  }
  if (input.loadUnit !== 'kg' && input.loadUnit !== 'lb') {
    throw createAppError('ERR-VAL-INPUT', 'unidade deve ser kg ou lb');
  }
  return {
    targetRepsMin: input.targetRepsMin,
    targetRepsMax: input.targetRepsMax,
    weightIncrement: round2(input.weightIncrement),
    loadUnit: input.loadUnit,
  };
}

export function resolveTargetUnit(defaultUnit: LoadUnit, unitMode: AnalyticsUnitMode): LoadUnit {
  if (unitMode === 'KG') {
    return 'kg';
  }
  if (unitMode === 'LB') {
    return 'lb';
  }
  return defaultUnit;
}

function buildEvidence(
  session: NormalizedSessionMetrics,
  targetRepsMin: number,
  targetRepsMax: number,
): ProgressionSessionEvidence {
  const repsList = session.normalizedSets.map((set) => set.reps);
  const minReps = repsList.length > 0 ? Math.min(...repsList) : 0;
  const maxReps = repsList.length > 0 ? Math.max(...repsList) : 0;
  const allSetsAtOrAboveMax =
    repsList.length > 0 && repsList.every((reps) => reps >= targetRepsMax);
  const setsBelowMinCount = repsList.filter((reps) => reps < targetRepsMin).length;

  return {
    sessionId: session.sessionId,
    sessionDate: session.sessionDate,
    workoutTitleSnapshot: session.workoutTitleSnapshot,
    workingLoad: session.maxLoad,
    minReps,
    maxReps,
    avgReps: session.avgReps,
    setCount: session.completedSetCount,
    allSetsAtOrAboveMax,
    setsBelowMinCount,
  };
}

function computePercentage(delta: number, currentLoad: number): number | null {
  if (!Number.isFinite(currentLoad) || currentLoad <= 0) {
    return null;
  }
  return round1((delta / currentLoad) * 100);
}

function computeConfidence(
  comparableCount: number,
  hasMixedConversion: boolean,
  recentEvidence: readonly ProgressionSessionEvidence[],
): ConfidenceLevel {
  if (comparableCount < MIN_COMPARABLE_SESSIONS) {
    return 'LOW';
  }
  const setCounts = new Set(recentEvidence.map((item) => item.setCount));
  const consistentSetCounts = setCounts.size === 1;
  if (comparableCount >= 6 && !hasMixedConversion && consistentSetCounts) {
    return 'HIGH';
  }
  if (comparableCount >= 4 && (!hasMixedConversion || consistentSetCounts)) {
    return 'MEDIUM';
  }
  return 'LOW';
}

function buildSignature(params: {
  readonly exerciseId: string;
  readonly status: ProgressionStatus;
  readonly latestSessionId: string | null;
  readonly latestSessionDate: string | null;
  readonly currentLoad: number | null;
  readonly suggestedLoad: number | null;
  readonly targetRepsMin: number;
  readonly targetRepsMax: number;
  readonly weightIncrement: number;
  readonly unit: LoadUnit;
}): string {
  return [
    params.exerciseId,
    params.status,
    params.latestSessionId ?? 'none',
    params.latestSessionDate ?? 'none',
    params.currentLoad ?? 'null',
    params.suggestedLoad ?? 'null',
    `${params.targetRepsMin}-${params.targetRepsMax}`,
    params.weightIncrement,
    params.unit,
  ].join('|');
}

export interface EvaluateExerciseProgressionParams {
  readonly exerciseId: string;
  readonly records: readonly ExerciseSessionRecord[];
  readonly settings: ExerciseProgressionSettings;
  readonly unitMode?: AnalyticsUnitMode;
}

export function evaluateExerciseProgression(
  params: EvaluateExerciseProgressionParams,
): ProgressionAnalysisResult {
  const { exerciseId, records, settings, unitMode = 'CONVERT_TO_DEFAULT' } = params;
  const targetUnit = resolveTargetUnit(settings.loadUnit, unitMode);
  const detectedUnits = detectUnitsInRecords(records);
  const hasMixedUnits = detectedUnits.length > 1;
  const { targetRepsMin, targetRepsMax, weightIncrement } = settings;

  const validRecords = records.filter((record) => record.sets.length > 0);
  let comparableNormalized: NormalizedSessionMetrics[] = [];
  let excludedDifferentUnitSessionCount = 0;
  let convertedFromMixedUnits = false;

  if (unitMode === 'FILTER_DEFAULT_ONLY') {
    for (const record of validRecords) {
      const sameUnitSets = record.sets.filter((set) => set.loadUnit === targetUnit);
      if (sameUnitSets.length === 0) {
        excludedDifferentUnitSessionCount += 1;
        continue;
      }
      if (sameUnitSets.length !== record.sets.length) {
        excludedDifferentUnitSessionCount += 1;
      }
      comparableNormalized.push(
        normalizeSessionMetrics({ ...record, sets: sameUnitSets }, targetUnit),
      );
    }
  } else {
    comparableNormalized = validRecords.map((record) => {
      const normalized = normalizeSessionMetrics(record, targetUnit);
      if (normalized.convertedFromMixedUnits) {
        convertedFromMixedUnits = true;
      }
      return normalized;
    });
  }

  comparableNormalized = sortSessionsChronologically(comparableNormalized);
  const comparableCount = comparableNormalized.length;
  const evidenceAll = comparableNormalized.map((session) =>
    buildEvidence(session, targetRepsMin, targetRepsMax),
  );
  const recentEvidence = evidenceAll.slice(-5);
  const latestEvidence = evidenceAll[evidenceAll.length - 1] ?? null;
  const currentLoad = latestEvidence ? latestEvidence.workingLoad : null;

  const baseExplanation: string[] = [];
  if (convertedFromMixedUnits) {
    baseExplanation.push(
      `Foram detectadas cargas em unidades mistas (kg/lb); os valores foram convertidos para ${targetUnit} (1 lb = 0,45359237 kg) para manter comparabilidade.`,
    );
  }
  if (excludedDifferentUnitSessionCount > 0) {
    baseExplanation.push(
      `${excludedDifferentUnitSessionCount} sessão(ões) em unidade diferente de ${targetUnit} foram excluídas da comparação direta.`,
    );
  }

  if (comparableCount < MIN_COMPARABLE_SESSIONS) {
    const missing = MIN_COMPARABLE_SESSIONS - comparableCount;
    const status: ProgressionStatus = 'INSUFFICIENT_DATA';
    const signature = buildSignature({
      exerciseId,
      status,
      latestSessionId: latestEvidence?.sessionId ?? null,
      latestSessionDate: latestEvidence?.sessionDate ?? null,
      currentLoad,
      suggestedLoad: null,
      targetRepsMin,
      targetRepsMax,
      weightIncrement,
      unit: targetUnit,
    });
    return {
      status,
      statusLabel: PROGRESSION_STATUS_LABELS[status],
      unit: targetUnit,
      currentLoad,
      suggestedLoad: null,
      suggestedIncrement: null,
      estimatedPercentage: null,
      sessionsConsideredCount: comparableCount,
      comparableSessionsUsed: recentEvidence,
      reason: `São necessárias pelo menos ${MIN_COMPARABLE_SESSIONS} sessões concluídas comparáveis. Faltam ${missing} sessão(ões).`,
      calculationsExplanation: [
        ...baseExplanation,
        `Sessões concluídas comparáveis encontradas: ${comparableCount} (mínimo exigido: ${MIN_COMPARABLE_SESSIONS}).`,
        `Faixa alvo configurada: ${targetRepsMin}–${targetRepsMax} repetições | Incremento configurado: ${weightIncrement} ${targetUnit}.`,
      ],
      confidence: 'LOW',
      confidenceLabel: CONFIDENCE_LEVEL_LABELS.LOW,
      isDismissed: settings.dismissedSuggestionSignature === signature,
      suggestionSignature: signature,
      disclaimerText: PROGRESSION_DISCLAIMER,
      hasMixedUnits,
      convertedFromMixedUnits,
      excludedDifferentUnitSessionCount,
      targetRepsMin,
      targetRepsMax,
      weightIncrement,
    };
  }

  const lastTwo = evidenceAll.slice(-2);
  const prev = lastTwo[0]!;
  const latest = lastTwo[1]!;
  const lastThree = evidenceAll.slice(-3);

  const loadMaintainedOrIncreased = latest.workingLoad >= prev.workingLoad - 0.01;
  const bothHitUpperBound = prev.allSetsAtOrAboveMax && latest.allSetsAtOrAboveMax;

  const isStrugglingSession = (item: ProgressionSessionEvidence): boolean =>
    item.setsBelowMinCount > 0 &&
    (item.avgReps < targetRepsMin || item.setsBelowMinCount * 2 >= item.setCount);

  const strugglingInLastThreeCount = lastThree.filter(isStrugglingSession).length;
  const consecutiveStruggle = isStrugglingSession(prev) && isStrugglingSession(latest);

  let status: ProgressionStatus;
  let suggestedLoad: number | null;
  let suggestedIncrement: number | null;
  let estimatedPercentage: number | null;
  let reason: string;
  const calculationsExplanation: string[] = [...baseExplanation];

  calculationsExplanation.push(
    `Faixa alvo configurada: ${targetRepsMin}–${targetRepsMax} repetições | Incremento: ${weightIncrement} ${targetUnit}.`,
  );
  calculationsExplanation.push(
    `Penúltima sessão (${prev.sessionDate}): ${prev.workingLoad} ${targetUnit}, reps [${prev.minReps}–${prev.maxReps}] em ${prev.setCount} série(s).`,
  );
  calculationsExplanation.push(
    `Última sessão (${latest.sessionDate}): ${latest.workingLoad} ${targetUnit}, reps [${latest.minReps}–${latest.maxReps}] em ${latest.setCount} série(s).`,
  );

  if (bothHitUpperBound && loadMaintainedOrIncreased) {
    status = 'INCREASE';
    const baseLoad = latest.workingLoad;
    suggestedIncrement = weightIncrement;
    suggestedLoad = round2(baseLoad + weightIncrement);
    estimatedPercentage = computePercentage(weightIncrement, baseLoad);
    reason = `Você atingiu o limite superior (${targetRepsMax} reps) em todas as séries válidas nas últimas 2 sessões consecutivas.`;
    if (estimatedPercentage !== null) {
      calculationsExplanation.push(
        `Cálculo: (${weightIncrement} / ${baseLoad}) × 100 = ${estimatedPercentage}% → carga sugerida: ${suggestedLoad} ${targetUnit}.`,
      );
    } else {
      calculationsExplanation.push(
        `Como a carga atual é 0 ${targetUnit}, a porcentagem relativa não se aplica (carga sugerida: ${suggestedLoad} ${targetUnit}).`,
      );
    }
  } else if (consecutiveStruggle || strugglingInLastThreeCount >= 2) {
    status = 'REEVALUATE';
    const baseLoad = latest.workingLoad;
    if (baseLoad > 0) {
      const reduced = round2(Math.max(0, baseLoad - weightIncrement));
      const delta = round2(reduced - baseLoad);
      suggestedLoad = reduced;
      suggestedIncrement = delta;
      estimatedPercentage = computePercentage(delta, baseLoad);
      calculationsExplanation.push(
        `Dificuldade recorrente: ${strugglingInLastThreeCount} de ${lastThree.length} sessões recentes ficaram abaixo do mínimo (${targetRepsMin} reps).`,
      );
      calculationsExplanation.push(
        `Cálculo opcional de alívio: (${delta} / ${baseLoad}) × 100 = ${estimatedPercentage ?? 'N/D'}% → referência sugerida: ${reduced} ${targetUnit}.`,
      );
    } else {
      suggestedLoad = null;
      suggestedIncrement = null;
      estimatedPercentage = null;
      calculationsExplanation.push(
        `Dificuldade recorrente em atingir ${targetRepsMin} reps com carga 0 ${targetUnit}. Avalie descanso, execução ou assistência.`,
      );
    }
    reason = `Dificuldade recorrente em atingir o limite inferior (${targetRepsMin} reps) nas sessões recentes. Reavalie a carga, o descanso ou o volume.`;
  } else {
    status = 'MAINTAIN';
    const baseLoad = latest.workingLoad;
    suggestedLoad = baseLoad;
    suggestedIncrement = 0;
    estimatedPercentage = baseLoad > 0 ? 0 : null;
    reason = `Desempenho consistente na faixa ${targetRepsMin}–${targetRepsMax} reps, ainda sem 2 sessões consecutivas atingindo ${targetRepsMax} reps em todas as séries.`;
    calculationsExplanation.push(
      `Critério de aumento: atingir ≥ ${targetRepsMax} reps em todas as séries por 2 sessões consecutivas.`,
    );
    calculationsExplanation.push(
      `Status atual: manter ${baseLoad} ${targetUnit} (variação 0${estimatedPercentage !== null ? '%' : ' — N/D'}).`,
    );
  }

  const confidence = computeConfidence(comparableCount, convertedFromMixedUnits, lastThree);
  const signature = buildSignature({
    exerciseId,
    status,
    latestSessionId: latest.sessionId,
    latestSessionDate: latest.sessionDate,
    currentLoad,
    suggestedLoad,
    targetRepsMin,
    targetRepsMax,
    weightIncrement,
    unit: targetUnit,
  });

  return {
    status,
    statusLabel: PROGRESSION_STATUS_LABELS[status],
    unit: targetUnit,
    currentLoad,
    suggestedLoad,
    suggestedIncrement,
    estimatedPercentage,
    sessionsConsideredCount: comparableCount,
    comparableSessionsUsed: recentEvidence,
    reason,
    calculationsExplanation,
    confidence,
    confidenceLabel: CONFIDENCE_LEVEL_LABELS[confidence],
    isDismissed: settings.dismissedSuggestionSignature === signature,
    suggestionSignature: signature,
    disclaimerText: PROGRESSION_DISCLAIMER,
    hasMixedUnits,
    convertedFromMixedUnits,
    excludedDifferentUnitSessionCount,
    targetRepsMin,
    targetRepsMax,
    weightIncrement,
  };
}
