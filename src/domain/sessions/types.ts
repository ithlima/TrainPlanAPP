/**
 * Tipos puros de execução de sessões, visualização comparativa (Inicial / Último / Atual)
 * e projeções locais de Histórico, Calendário, Gráficos e Indicadores.
 */
import type { LoadUnit, SessionExercise, SessionSet, WorkoutSession } from '../entities/types';

export interface LoadRepsSnapshot {
  readonly load: number;
  readonly reps: number;
  readonly loadUnit: LoadUnit;
}

/** Série enriquecida para diferenciar visualmente Inicial, Último e Resultado Atual. */
export interface SessionSetComparisonView {
  readonly set: SessionSet;
  readonly initialPrescription: LoadRepsSnapshot | null;
  readonly previousReference: LoadRepsSnapshot | null;
  readonly isExtraSet: boolean;
}

export interface SessionExerciseView {
  readonly exercise: SessionExercise;
  readonly sets: readonly SessionSetComparisonView[];
}

export interface VolumeByUnit {
  readonly kg: number;
  readonly lb: number;
}

export interface SessionExecutionView {
  readonly session: WorkoutSession;
  readonly exercises: readonly SessionExerciseView[];
  readonly completedSetsCount: number;
  readonly pendingSetsCount: number;
  readonly totalSetsCount: number;
  readonly volumeByUnit: VolumeByUnit;
}

export interface SessionHistoryEntry {
  readonly session: WorkoutSession;
  readonly exerciseCount: number;
  readonly completedSetCount: number;
  readonly volumeByUnit: VolumeByUnit;
}

/** Ponto cronológico puro para gráficos de evolução (exclusivo de sessões `COMPLETED`). */
export interface ExerciseProgressPoint {
  readonly sessionId: string;
  readonly sessionDate: string;
  readonly completedAt: string;
  readonly maxLoad: number;
  readonly totalReps: number;
  readonly totalVolume: number;
  readonly loadUnit: LoadUnit;
  readonly completedSetCount: number;
}

export interface CalendarDayStatus {
  readonly date: string;
  readonly completedSessions: readonly WorkoutSession[];
  readonly hasCompletedWorkout: boolean;
  readonly isRestDay: boolean;
  readonly hasRestDayOverlap: boolean;
  readonly scheduledTemplateIds: readonly string[];
}

export interface DashboardIndicators {
  readonly totalCompletedSessions: number;
  readonly completedLast7Days: number;
  readonly lastCompletedDate: string | null;
  readonly totalCompletedSets: number;
  readonly volumeByUnit: VolumeByUnit;
  readonly activeInProgressSessionId: string | null;
}
