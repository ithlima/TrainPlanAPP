/**
 * Regras e cálculos puros de sessões, métricas de volume e prontidão de Check-in.
 * Nenhum import de React, Expo ou SQLite.
 */
import type { SessionSet } from '../entities/types';
import type { AppError } from '../errors/AppError';
import { createAppError } from '../errors/codes';
import { err, ok } from '../result/Result';
import type { Result } from '../result/Result';
import { formatCivilDatePtBr } from '../templates/validation';

import type { SessionExerciseView, VolumeByUnit } from './types';

function addVolumeCents(currentCents: number, load: number, reps: number): number {
  return currentCents + Math.round(load * 100) * reps;
}

export function buildDefaultFreeSessionTitle(civilDate: string): string {
  return `Treino avulso — ${formatCivilDatePtBr(civilDate)}`;
}

export interface SessionDateTimeSnapshot {
  readonly sessionDate: string;
  readonly localStartTime: string;
  readonly startedAt: string;
  readonly timezoneOffsetMinutes: number;
}

/**
 * Resolve data civil (`YYYY-MM-DD`), horário local (`HH:MM:SS`), timestamp UTC e offset.
 * Quando `nowIso` já vem de um relógio determinístico, preserva-o integralmente.
 */
export function resolveSessionDateAndTime(nowIso: string): SessionDateTimeSnapshot {
  const date = new Date(nowIso);
  const year = String(date.getFullYear());
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');

  return {
    sessionDate: `${year}-${month}-${day}`,
    localStartTime: `${hours}:${minutes}:${seconds}`,
    startedAt: date.toISOString(),
    timezoneOffsetMinutes: -date.getTimezoneOffset(),
  };
}

export interface SessionMetrics {
  readonly completedSetsCount: number;
  readonly pendingSetsCount: number;
  readonly totalSetsCount: number;
  readonly volumeByUnit: VolumeByUnit;
}

/** Calcula contagens e volume total por unidade considerando apenas séries `COMPLETED`. */
export function calculateSessionMetrics(exercises: readonly SessionExerciseView[]): SessionMetrics {
  let completedSetsCount = 0;
  let pendingSetsCount = 0;
  let totalSetsCount = 0;
  let kgCents = 0;
  let lbCents = 0;

  for (const exerciseView of exercises) {
    for (const setView of exerciseView.sets) {
      const { set } = setView;
      totalSetsCount += 1;
      if (set.completionStatus === 'PENDING') {
        pendingSetsCount += 1;
      } else if (
        set.completionStatus === 'COMPLETED' &&
        set.executedLoad !== null &&
        set.executedReps !== null
      ) {
        completedSetsCount += 1;
        if (set.loadUnit === 'kg') {
          kgCents = addVolumeCents(kgCents, set.executedLoad, set.executedReps);
        } else {
          lbCents = addVolumeCents(lbCents, set.executedLoad, set.executedReps);
        }
      }
    }
  }

  return {
    completedSetsCount,
    pendingSetsCount,
    totalSetsCount,
    volumeByUnit: {
      kg: kgCents / 100,
      lb: lbCents / 100,
    },
  };
}

export type PendingCheckInStrategy = 'MARK_ALL_COMPLETED' | 'SKIP_PENDING';

export function validateCheckInReadiness(
  sets: readonly SessionSet[],
  pendingStrategy?: PendingCheckInStrategy,
): Result<{ readonly pendingCount: number; readonly completedCount: number }, AppError> {
  const activeSets = sets.filter((set) => set.deletedAt === null);
  const pendingSets = activeSets.filter((set) => set.completionStatus === 'PENDING');
  const completedSets = activeSets.filter(
    (set) =>
      set.completionStatus === 'COMPLETED' &&
      set.executedLoad !== null &&
      set.executedReps !== null,
  );

  if (pendingSets.length > 0 && !pendingStrategy) {
    return err(createAppError('ERR-DOM-005', `${pendingSets.length} série(s) pendente(s)`));
  }

  const willHaveCompletedFromPending =
    pendingStrategy === 'MARK_ALL_COMPLETED' &&
    pendingSets.some(
      (set) =>
        (set.executedLoad ?? set.plannedLoad) !== null &&
        (set.executedReps ?? set.plannedReps) !== null,
    );

  if (completedSets.length === 0 && !willHaveCompletedFromPending) {
    return err(createAppError('ERR-DOM-004'));
  }

  return ok({ pendingCount: pendingSets.length, completedCount: completedSets.length });
}
