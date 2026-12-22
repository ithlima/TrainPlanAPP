/**
 * Tipos puros do módulo de Análise de Desempenho e Progressão (MOD-08).
 * Nenhum import de React, React Native, Expo, SQLite ou SVG.
 */
import type { Exercise, ExerciseProgressionSettings, LoadUnit } from '../entities/types';

export type AnalyticsPeriod = '30d' | '90d' | '180d' | 'ALL';

export const ANALYTICS_PERIOD_OPTIONS: readonly {
  readonly value: AnalyticsPeriod;
  readonly label: string;
}[] = [
  { value: '30d', label: '30 dias' },
  { value: '90d', label: '90 dias' },
  { value: '180d', label: '180 dias' },
  { value: 'ALL', label: 'Todo o período' },
];

export type AnalyticsUnitMode = 'CONVERT_TO_DEFAULT' | 'FILTER_DEFAULT_ONLY' | 'KG' | 'LB';

export type ProgressionStatus = 'INCREASE' | 'MAINTAIN' | 'REEVALUATE' | 'INSUFFICIENT_DATA';

export const PROGRESSION_STATUS_LABELS: Readonly<Record<ProgressionStatus, string>> = {
  INCREASE: 'Aumentar',
  MAINTAIN: 'Manter',
  REEVALUATE: 'Reavaliar',
  INSUFFICIENT_DATA: 'Dados insuficientes',
};

export type ConfidenceLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export const CONFIDENCE_LEVEL_LABELS: Readonly<Record<ConfidenceLevel, string>> = {
  LOW: 'Baixa',
  MEDIUM: 'Média',
  HIGH: 'Alta',
};

export interface ExerciseExecutedSetRecord {
  readonly sessionSetId: string;
  readonly setNumber: number;
  readonly executedLoad: number;
  readonly executedReps: number;
  readonly loadUnit: LoadUnit;
  readonly completedAt: string;
}

export interface ExerciseSessionRecord {
  readonly sessionId: string;
  readonly sessionDate: string;
  readonly completedAt: string;
  readonly workoutTitleSnapshot: string;
  readonly creationType: 'FREE' | 'TEMPLATE_BASED';
  readonly sourceTemplateId: string | null;
  readonly sets: readonly ExerciseExecutedSetRecord[];
}

export interface NormalizedSessionMetrics {
  readonly sessionId: string;
  readonly sessionDate: string;
  readonly completedAt: string;
  readonly workoutTitleSnapshot: string;
  readonly creationType: 'FREE' | 'TEMPLATE_BASED';
  readonly sourceTemplateId: string | null;
  readonly unit: LoadUnit;
  readonly maxLoad: number;
  readonly avgLoad: number;
  readonly totalReps: number;
  readonly avgReps: number;
  readonly totalVolume: number;
  readonly completedSetCount: number;
  readonly convertedFromMixedUnits: boolean;
  readonly bestEpley1RM: EpleyOneRepMaxResult;
  readonly normalizedSets: readonly {
    readonly setNumber: number;
    readonly load: number;
    readonly reps: number;
    readonly originalLoad: number;
    readonly originalUnit: LoadUnit;
  }[];
}

export interface EpleyOneRepMaxResult {
  readonly value: number | null;
  readonly label: string;
  readonly load: number | null;
  readonly reps: number | null;
}

export interface ExercisePersonalRecords {
  readonly unit: LoadUnit;
  readonly bestLoad: {
    readonly value: number;
    readonly sessionDate: string;
    readonly sessionId: string;
    readonly repsAtBestLoad: number;
  } | null;
  readonly bestSessionVolume: {
    readonly value: number;
    readonly sessionDate: string;
    readonly sessionId: string;
  } | null;
  readonly bestEpley1RM: {
    readonly value: number | null;
    readonly label: string;
    readonly sessionDate: string | null;
    readonly sessionId: string | null;
  };
}

export interface ChartDataPoint {
  readonly sessionId: string;
  readonly sessionDate: string;
  readonly label: string;
  readonly value: number;
}

export interface ExerciseChartSeries {
  readonly unit: LoadUnit;
  readonly loadEvolution: readonly ChartDataPoint[];
  readonly repsEvolution: readonly ChartDataPoint[];
  readonly volumeEvolution: readonly ChartDataPoint[];
  readonly bestLoadProgression: readonly ChartDataPoint[];
}

export interface SvgPoint {
  readonly x: number;
  readonly y: number;
  readonly value: number;
  readonly label: string;
  readonly sessionDate: string;
}

export interface SvgChartGeometry {
  readonly width: number;
  readonly height: number;
  readonly paddingLeft: number;
  readonly paddingRight: number;
  readonly paddingTop: number;
  readonly paddingBottom: number;
  readonly minValue: number;
  readonly maxValue: number;
  readonly points: readonly SvgPoint[];
  readonly polylinePoints: string;
  readonly gridLines: readonly { readonly y: number; readonly value: number }[];
}

export interface MetricDelta {
  readonly previous: number;
  readonly current: number;
  readonly absoluteDelta: number;
  readonly percentageDelta: number | null;
}

export interface SessionComparisonSummary {
  readonly unit: LoadUnit;
  readonly olderSession: NormalizedSessionMetrics;
  readonly newerSession: NormalizedSessionMetrics;
  readonly maxLoadDelta: MetricDelta;
  readonly avgLoadDelta: MetricDelta;
  readonly totalRepsDelta: MetricDelta;
  readonly totalVolumeDelta: MetricDelta;
}

export interface PeriodAggregateMetrics {
  readonly sessionCount: number;
  readonly totalVolume: number;
  readonly avgSessionVolume: number;
  readonly maxLoad: number;
  readonly avgRepsPerSet: number;
}

export interface PeriodComparisonSummary {
  readonly unit: LoadUnit;
  readonly currentRangeLabel: string;
  readonly previousRangeLabel: string;
  readonly current: PeriodAggregateMetrics;
  readonly previous: PeriodAggregateMetrics;
  readonly volumeDelta: MetricDelta;
  readonly maxLoadDelta: MetricDelta;
  readonly sessionCountDelta: MetricDelta;
}

export interface ProgressionSessionEvidence {
  readonly sessionId: string;
  readonly sessionDate: string;
  readonly workoutTitleSnapshot: string;
  readonly workingLoad: number;
  readonly minReps: number;
  readonly maxReps: number;
  readonly avgReps: number;
  readonly setCount: number;
  readonly allSetsAtOrAboveMax: boolean;
  readonly setsBelowMinCount: number;
}

export interface ProgressionAnalysisResult {
  readonly status: ProgressionStatus;
  readonly statusLabel: string;
  readonly unit: LoadUnit;
  readonly currentLoad: number | null;
  readonly suggestedLoad: number | null;
  readonly suggestedIncrement: number | null;
  readonly estimatedPercentage: number | null;
  readonly sessionsConsideredCount: number;
  readonly comparableSessionsUsed: readonly ProgressionSessionEvidence[];
  readonly reason: string;
  readonly calculationsExplanation: readonly string[];
  readonly confidence: ConfidenceLevel;
  readonly confidenceLabel: string;
  readonly isDismissed: boolean;
  readonly suggestionSignature: string;
  readonly disclaimerText: string;
  readonly hasMixedUnits: boolean;
  readonly convertedFromMixedUnits: boolean;
  readonly excludedDifferentUnitSessionCount: number;
  readonly targetRepsMin: number;
  readonly targetRepsMax: number;
  readonly weightIncrement: number;
}

export interface UpdateProgressionSettingsInput {
  readonly targetRepsMin: number;
  readonly targetRepsMax: number;
  readonly weightIncrement: number;
  readonly loadUnit: LoadUnit;
}

export interface ExercisePerformanceView {
  readonly exercise: Exercise;
  readonly settings: ExerciseProgressionSettings;
  readonly isUsingDefaultSettings: boolean;
  readonly period: AnalyticsPeriod;
  readonly unitMode: AnalyticsUnitMode;
  readonly activeUnit: LoadUnit;
  readonly detectedUnits: readonly LoadUnit[];
  readonly hasMixedUnits: boolean;
  readonly totalCompletedSessionsAllTime: number;
  readonly filteredSessions: readonly NormalizedSessionMetrics[];
  readonly allTimeSessions: readonly NormalizedSessionMetrics[];
  readonly personalRecords: ExercisePersonalRecords;
  readonly periodComparison: PeriodComparisonSummary | null;
  readonly sessionComparison: SessionComparisonSummary | null;
  readonly chartSeries: ExerciseChartSeries;
  readonly progression: ProgressionAnalysisResult;
}

export interface ExerciseAnalyticsSummaryItem {
  readonly exercise: Exercise;
  readonly completedSessionCount: number;
  readonly lastSessionDate: string | null;
  readonly bestLoad: number | null;
  readonly bestLoadUnit: LoadUnit;
}
