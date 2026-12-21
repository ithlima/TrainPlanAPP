import {
  analyzeTemplateDiff,
  createAppError,
  renumberExercises,
  validateTemplateDraftForActivation,
  validateTemplateDraftForSaveAsDraft,
} from '@/domain';
import type {
  RepositoryRegistry,
  StructuralChangeOptions,
  TemplateBuilderDraft,
  TemplateExerciseDraft,
  TemplateVersionDiff,
  UnitOfWork,
  WorkoutTemplateExerciseWithSets,
  WorkoutTemplateWithStructure,
} from '@/domain';

export interface SaveTemplateOptions {
  readonly confirmStructuralChange?: boolean;
}

export interface TemplateSaveResult {
  readonly template: WorkoutTemplateWithStructure;
  readonly versionIncremented: boolean;
  readonly diff: TemplateVersionDiff | null;
}

function roundLoad(value: number): number {
  return Math.round(value * 100) / 100;
}

function normalizeNotes(notes: string | null): string | null {
  if (notes === null) {
    return null;
  }
  const trimmed = notes.trim();
  return trimmed.length === 0 ? null : trimmed;
}

function normalizeTitle(title: string): string {
  return title.trim().replace(/\s+/g, ' ');
}

function createZeroDiff(): TemplateVersionDiff {
  return {
    titleChanged: false,
    exercisesAdded: 0,
    exercisesRemoved: 0,
    exercisesReordered: false,
    setsAdded: 0,
    setsRemoved: 0,
    setsReordered: false,
    prescriptionChanged: false,
    hasStructuralChange: false,
    requiresVersionIncrement: false,
    keptTemplateExerciseIds: [],
    removedTemplateExerciseIds: [],
    keptTemplateSetIds: [],
    removedTemplateSetIds: [],
  };
}

/**
 * Converte um modelo persistido em rascunho de edição preservando todos os IDs estáveis.
 */
export function templateStructureToDraft(
  structure: WorkoutTemplateWithStructure,
): TemplateBuilderDraft {
  return {
    templateId: structure.template.id,
    title: structure.template.title,
    notes: structure.template.notes,
    exercises: structure.exercises.map((entry) => ({
      id: entry.exercise.id,
      exerciseId: entry.exercise.exerciseId,
      exerciseNameSnapshot: entry.exercise.exerciseNameSnapshot,
      muscleGroupSnapshot: entry.exercise.muscleGroupSnapshot,
      equipmentSnapshot: entry.exercise.equipmentSnapshot,
      loadModalitySnapshot: entry.exercise.loadModalitySnapshot,
      defaultUnitSnapshot: entry.exercise.defaultUnitSnapshot,
      displayOrder: entry.exercise.displayOrder,
      notes: entry.exercise.notes,
      sets: entry.sets.map((setEntry) => ({
        id: setEntry.set.id,
        setOrder: setEntry.set.setOrder,
        initialLoad: setEntry.set.initialLoad,
        initialReps: setEntry.set.initialReps,
        loadUnit: setEntry.set.loadUnit,
      })),
    })),
  };
}

/**
 * Orquestra criação, rascunhos, edição e versionamento de modelos (`MOD-02`, `MOD-04`, `MOD-05`).
 * Mantém IDs estáveis de exercícios/séries preservados para nunca apagar referências sem necessidade
 * e nunca modifica sessões antigas.
 */
export class TemplateBuilderService {
  constructor(private readonly unitOfWork: UnitOfWork) {}

  async saveDraft(draft: TemplateBuilderDraft): Promise<TemplateSaveResult> {
    const normalizedDraft: TemplateBuilderDraft = {
      ...draft,
      title: normalizeTitle(draft.title),
      notes: normalizeNotes(draft.notes),
      exercises: renumberExercises(draft.exercises),
    };
    const validation = validateTemplateDraftForSaveAsDraft(normalizedDraft);
    if (!validation.valid) {
      const first = validation.issues[0];
      throw createAppError(first?.code ?? 'ERR-VAL-INPUT', first?.message);
    }

    return this.unitOfWork.runInTransaction(async ({ repositories }) => {
      if (!normalizedDraft.templateId) {
        const created = await repositories.workoutTemplates.create({
          title: normalizedDraft.title,
          status: 'DRAFT',
          notes: normalizedDraft.notes,
        });
        await this.insertAllExercisesAndSets(repositories, created.id, normalizedDraft.exercises, {
          confirmStructuralChange: true,
          skipVersionBump: true,
        });
        const full = await repositories.workoutTemplates.findWithStructureById(created.id);
        if (!full) {
          throw createAppError('ERR-INT-001', 'falha ao carregar rascunho criado');
        }
        return { template: full, versionIncremented: false, diff: null };
      }

      const existing = await repositories.workoutTemplates.findWithStructureById(
        normalizedDraft.templateId,
      );
      if (!existing) {
        throw createAppError('ERR-DOM-NOT-FOUND', 'modelo de treino');
      }
      if (existing.template.status !== 'DRAFT') {
        throw createAppError(
          'ERR-DOM-INVALID-STATE',
          'apenas modelos em rascunho podem ser salvos como rascunho',
        );
      }

      await this.syncStructure(repositories, existing, normalizedDraft, {
        confirmStructuralChange: true,
        skipVersionBump: true,
      });
      const updated = await repositories.workoutTemplates.findWithStructureById(
        existing.template.id,
      );
      if (!updated) {
        throw createAppError('ERR-INT-001', 'falha ao carregar rascunho atualizado');
      }
      return { template: updated, versionIncremented: false, diff: null };
    });
  }

  async saveTemplate(
    draft: TemplateBuilderDraft,
    options: SaveTemplateOptions = {},
  ): Promise<TemplateSaveResult> {
    const normalizedDraft: TemplateBuilderDraft = {
      ...draft,
      title: normalizeTitle(draft.title),
      notes: normalizeNotes(draft.notes),
      exercises: renumberExercises(draft.exercises),
    };
    const validation = validateTemplateDraftForActivation(normalizedDraft);
    if (!validation.valid) {
      const first = validation.issues[0];
      throw createAppError(first?.code ?? 'ERR-VAL-INPUT', first?.message);
    }

    return this.unitOfWork.runInTransaction(async ({ repositories }) => {
      // Caso 1: Novo modelo.
      if (!normalizedDraft.templateId) {
        const created = await repositories.workoutTemplates.create({
          title: normalizedDraft.title,
          status: 'DRAFT',
          notes: normalizedDraft.notes,
        });
        await this.insertAllExercisesAndSets(repositories, created.id, normalizedDraft.exercises, {
          confirmStructuralChange: true,
          skipVersionBump: true,
        });
        await repositories.workoutTemplates.activate(created.id);
        const full = await repositories.workoutTemplates.findWithStructureById(created.id);
        if (!full) {
          throw createAppError('ERR-INT-001', 'falha ao carregar modelo criado');
        }
        return { template: full, versionIncremented: false, diff: createZeroDiff() };
      }

      const existing = await repositories.workoutTemplates.findWithStructureById(
        normalizedDraft.templateId,
      );
      if (!existing) {
        throw createAppError('ERR-DOM-NOT-FOUND', 'modelo de treino');
      }

      // Caso 2: Publicação de rascunho existente (permanece na versão 1).
      if (existing.template.status === 'DRAFT') {
        await this.syncStructure(repositories, existing, normalizedDraft, {
          confirmStructuralChange: true,
          skipVersionBump: true,
        });
        await repositories.workoutTemplates.activate(existing.template.id);
        const activated = await repositories.workoutTemplates.findWithStructureById(
          existing.template.id,
        );
        if (!activated) {
          throw createAppError('ERR-INT-001', 'falha ao carregar modelo publicado');
        }
        return { template: activated, versionIncremented: false, diff: createZeroDiff() };
      }

      // Caso 3: Edição de modelo ACTIVE ou ARCHIVED com diff e versionamento único.
      const diff = analyzeTemplateDiff(existing, normalizedDraft);
      if (diff.hasStructuralChange && options.confirmStructuralChange !== true) {
        throw createAppError('ERR-DOM-STRUCTURAL-CONFIRMATION');
      }

      const syncOptions: StructuralChangeOptions = {
        confirmStructuralChange: true,
        skipVersionBump: true,
      };
      await this.syncStructure(repositories, existing, normalizedDraft, syncOptions);

      let versionIncremented = false;
      if (diff.requiresVersionIncrement) {
        await repositories.workoutTemplates.incrementStructuralVersion(existing.template.id, {
          confirmStructuralChange: true,
        });
        versionIncremented = true;
      }

      const updated = await repositories.workoutTemplates.findWithStructureById(
        existing.template.id,
      );
      if (!updated) {
        throw createAppError('ERR-INT-001', 'falha ao carregar modelo atualizado');
      }
      return { template: updated, versionIncremented, diff };
    });
  }

  private async insertAllExercisesAndSets(
    repositories: RepositoryRegistry,
    templateId: string,
    exercises: readonly TemplateExerciseDraft[],
    options: StructuralChangeOptions,
  ): Promise<void> {
    for (const exerciseDraft of exercises) {
      const createdExercise = await repositories.workoutTemplateExercises.add(
        {
          id: exerciseDraft.id,
          templateId,
          exerciseId: exerciseDraft.exerciseId,
          notes: normalizeNotes(exerciseDraft.notes),
        },
        options,
      );
      for (const setDraft of exerciseDraft.sets) {
        await repositories.workoutTemplateSets.add(
          {
            id: setDraft.id,
            templateExerciseId: createdExercise.id,
            initialLoad: roundLoad(setDraft.initialLoad),
            initialReps: setDraft.initialReps,
            loadUnit: setDraft.loadUnit,
          },
          options,
        );
      }
    }
  }

  private async syncStructure(
    repositories: RepositoryRegistry,
    existing: WorkoutTemplateWithStructure,
    draft: TemplateBuilderDraft,
    options: StructuralChangeOptions,
  ): Promise<void> {
    const templateId = existing.template.id;
    const existingTitle = normalizeTitle(existing.template.title);
    const existingNotes = normalizeNotes(existing.template.notes);
    if (existingTitle !== draft.title || existingNotes !== draft.notes) {
      await repositories.workoutTemplates.updateDetails(templateId, {
        title: draft.title,
        notes: draft.notes,
      });
    }

    const existingExercisesById = new Map<string, WorkoutTemplateExerciseWithSets>(
      existing.exercises.map((entry) => [entry.exercise.id, entry]),
    );
    const keptDraftExerciseIds = new Set(
      draft.exercises
        .map((entry) => entry.id)
        .filter((id): id is string => id !== undefined && existingExercisesById.has(id)),
    );

    // 1. Remover exercícios excluídos (apaga somente suas referências, nunca histórico).
    for (const existingEntry of existing.exercises) {
      if (!keptDraftExerciseIds.has(existingEntry.exercise.id)) {
        await repositories.workoutTemplateExercises.softDelete(existingEntry.exercise.id, options);
      }
    }

    // 2. Atualizar exercícios mantidos e inserir novos preservando ordem final.
    const finalExerciseIds: string[] = [];
    for (const draftExercise of draft.exercises) {
      const existingEntry =
        draftExercise.id !== undefined ? existingExercisesById.get(draftExercise.id) : undefined;

      if (!existingEntry) {
        const createdExercise = await repositories.workoutTemplateExercises.add(
          {
            id: draftExercise.id,
            templateId,
            exerciseId: draftExercise.exerciseId,
            notes: normalizeNotes(draftExercise.notes),
          },
          options,
        );
        finalExerciseIds.push(createdExercise.id);
        for (const setDraft of draftExercise.sets) {
          await repositories.workoutTemplateSets.add(
            {
              id: setDraft.id,
              templateExerciseId: createdExercise.id,
              initialLoad: roundLoad(setDraft.initialLoad),
              initialReps: setDraft.initialReps,
              loadUnit: setDraft.loadUnit,
            },
            options,
          );
        }
        continue;
      }

      const persistedExerciseId = existingEntry.exercise.id;
      finalExerciseIds.push(persistedExerciseId);

      const normalizedNotes = normalizeNotes(draftExercise.notes);
      if (normalizeNotes(existingEntry.exercise.notes) !== normalizedNotes) {
        await repositories.workoutTemplateExercises.updateNotes(
          persistedExerciseId,
          normalizedNotes,
        );
      }

      // Sincronizar séries mantendo IDs estáveis.
      const existingSetsById = new Map(
        existingEntry.sets.map((setEntry) => [setEntry.set.id, setEntry.set]),
      );
      const keptDraftSetIds = new Set(
        draftExercise.sets
          .map((set) => set.id)
          .filter((id): id is string => id !== undefined && existingSetsById.has(id)),
      );

      for (const existingSetEntry of existingEntry.sets) {
        if (!keptDraftSetIds.has(existingSetEntry.set.id)) {
          await repositories.workoutTemplateSets.softDelete(existingSetEntry.set.id, options);
        }
      }

      const finalSetIds: string[] = [];
      for (const setDraft of draftExercise.sets) {
        const existingSet =
          setDraft.id !== undefined ? existingSetsById.get(setDraft.id) : undefined;
        if (!existingSet) {
          const createdSet = await repositories.workoutTemplateSets.add(
            {
              id: setDraft.id,
              templateExerciseId: persistedExerciseId,
              initialLoad: roundLoad(setDraft.initialLoad),
              initialReps: setDraft.initialReps,
              loadUnit: setDraft.loadUnit,
            },
            options,
          );
          finalSetIds.push(createdSet.id);
          continue;
        }

        finalSetIds.push(existingSet.id);
        if (
          roundLoad(existingSet.initialLoad) !== roundLoad(setDraft.initialLoad) ||
          existingSet.initialReps !== setDraft.initialReps ||
          existingSet.loadUnit !== setDraft.loadUnit
        ) {
          await repositories.workoutTemplateSets.updatePrescription(existingSet.id, {
            initialLoad: roundLoad(setDraft.initialLoad),
            initialReps: setDraft.initialReps,
            loadUnit: setDraft.loadUnit,
          });
        }
      }

      if (finalSetIds.length > 0) {
        const currentSetOrder = (
          await repositories.workoutTemplateSets.listByTemplateExercise(persistedExerciseId)
        ).map((set) => set.id);
        const needsSetReorder =
          currentSetOrder.length === finalSetIds.length &&
          currentSetOrder.some((id, index) => id !== finalSetIds[index]);
        if (needsSetReorder) {
          await repositories.workoutTemplateSets.reorder(persistedExerciseId, finalSetIds, options);
        }
      }
    }

    if (finalExerciseIds.length > 0) {
      const currentExerciseOrder = (
        await repositories.workoutTemplateExercises.listByTemplate(templateId)
      ).map((item) => item.id);
      const needsExerciseReorder =
        currentExerciseOrder.length === finalExerciseIds.length &&
        currentExerciseOrder.some((id, index) => id !== finalExerciseIds[index]);
      if (needsExerciseReorder) {
        await repositories.workoutTemplateExercises.reorder(templateId, finalExerciseIds, options);
      }
    }
  }
}
