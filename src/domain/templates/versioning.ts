/**
 * Comparação determinística para edição e versionamento de modelos (`MOD-05`).
 * Mantém IDs estáveis das séries/exercícios preservados para nunca apagar referências sem necessidade.
 */
import type { WorkoutTemplateWithStructure } from '../entities/types';

import type { TemplateBuilderDraft, TemplateVersionDiff } from './types';

function cleanSpaces(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

function roundLoad(value: number): number {
  return Math.round(value * 100) / 100;
}

function sameSequence(left: readonly string[], right: readonly string[]): boolean {
  if (left.length !== right.length) {
    return false;
  }
  return left.every((value, index) => value === right[index]);
}

export function analyzeTemplateDiff(
  existing: WorkoutTemplateWithStructure,
  draft: TemplateBuilderDraft,
): TemplateVersionDiff {
  const titleChanged = cleanSpaces(existing.template.title) !== cleanSpaces(draft.title);

  const existingExercisesById = new Map(
    existing.exercises.map((entry) => [entry.exercise.id, entry]),
  );
  const draftExerciseIds = new Set(
    draft.exercises.map((entry) => entry.id).filter((id): id is string => id !== undefined),
  );

  const keptTemplateExerciseIds: string[] = [];
  const removedTemplateExerciseIds: string[] = [];
  const keptTemplateSetIds: string[] = [];
  const removedTemplateSetIds: string[] = [];

  for (const entry of existing.exercises) {
    if (draftExerciseIds.has(entry.exercise.id)) {
      keptTemplateExerciseIds.push(entry.exercise.id);
    } else {
      removedTemplateExerciseIds.push(entry.exercise.id);
      for (const setEntry of entry.sets) {
        removedTemplateSetIds.push(setEntry.set.id);
      }
    }
  }

  let exercisesAdded = 0;
  let setsAdded = 0;
  let setsRemoved = 0;
  let setsReordered = false;
  let prescriptionChanged = false;

  const existingKeptExerciseOrder = existing.exercises
    .map((entry) => entry.exercise.id)
    .filter((id) => draftExerciseIds.has(id));
  const draftKeptExerciseOrder = draft.exercises
    .map((entry) => entry.id)
    .filter((id): id is string => id !== undefined && existingExercisesById.has(id));
  const exercisesReordered = !sameSequence(existingKeptExerciseOrder, draftKeptExerciseOrder);

  for (const draftExercise of draft.exercises) {
    if (draftExercise.id === undefined || !existingExercisesById.has(draftExercise.id)) {
      exercisesAdded += 1;
      setsAdded += draftExercise.sets.length;
      continue;
    }

    const existingExerciseEntry = existingExercisesById.get(draftExercise.id);
    if (!existingExerciseEntry) {
      continue;
    }

    const existingSetsById = new Map(
      existingExerciseEntry.sets.map((setEntry) => [setEntry.set.id, setEntry.set]),
    );
    const draftSetIds = new Set(
      draftExercise.sets.map((set) => set.id).filter((id): id is string => id !== undefined),
    );

    for (const existingSetEntry of existingExerciseEntry.sets) {
      if (draftSetIds.has(existingSetEntry.set.id)) {
        keptTemplateSetIds.push(existingSetEntry.set.id);
      } else {
        setsRemoved += 1;
        removedTemplateSetIds.push(existingSetEntry.set.id);
      }
    }

    const existingKeptSetOrder = existingExerciseEntry.sets
      .map((setEntry) => setEntry.set.id)
      .filter((id) => draftSetIds.has(id));
    const draftKeptSetOrder = draftExercise.sets
      .map((set) => set.id)
      .filter((id): id is string => id !== undefined && existingSetsById.has(id));
    if (!sameSequence(existingKeptSetOrder, draftKeptSetOrder)) {
      setsReordered = true;
    }

    for (const draftSet of draftExercise.sets) {
      if (draftSet.id === undefined || !existingSetsById.has(draftSet.id)) {
        setsAdded += 1;
        continue;
      }
      const existingSet = existingSetsById.get(draftSet.id);
      if (!existingSet) {
        continue;
      }
      if (
        roundLoad(existingSet.initialLoad) !== roundLoad(draftSet.initialLoad) ||
        existingSet.initialReps !== draftSet.initialReps ||
        existingSet.loadUnit !== draftSet.loadUnit
      ) {
        prescriptionChanged = true;
      }
    }
  }

  for (const removedExerciseId of removedTemplateExerciseIds) {
    const existingExerciseEntry = existingExercisesById.get(removedExerciseId);
    if (existingExerciseEntry) {
      setsRemoved += existingExerciseEntry.sets.length;
    }
  }

  const exercisesRemoved = removedTemplateExerciseIds.length;
  const hasStructuralChange =
    exercisesAdded > 0 ||
    exercisesRemoved > 0 ||
    exercisesReordered ||
    setsAdded > 0 ||
    setsRemoved > 0 ||
    setsReordered;

  return {
    titleChanged,
    exercisesAdded,
    exercisesRemoved,
    exercisesReordered,
    setsAdded,
    setsRemoved,
    setsReordered,
    prescriptionChanged,
    hasStructuralChange,
    requiresVersionIncrement: titleChanged || hasStructuralChange,
    keptTemplateExerciseIds,
    removedTemplateExerciseIds,
    keptTemplateSetIds,
    removedTemplateSetIds,
  };
}
