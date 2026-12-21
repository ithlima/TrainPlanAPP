/**
 * Tipos puros do formulário de criação/edição, biblioteca, detalhes e versionamento de modelos.
 */
import type {
  LoadModality,
  LoadUnit,
  TemplateSetLatestReference,
  WorkoutTemplate,
  WorkoutTemplateExercise,
  WorkoutTemplateSet,
} from '../entities/types';

/** Série em edição no formulário (preserva `id` estável quando já persistida). */
export interface TemplateSetDraft {
  readonly id?: string;
  readonly setOrder: number;
  readonly initialLoad: number;
  readonly initialReps: number;
  readonly loadUnit: LoadUnit;
}

/** Exercício em edição no formulário (preserva `id` estável quando já persistido). */
export interface TemplateExerciseDraft {
  readonly id?: string;
  readonly exerciseId: string;
  readonly exerciseNameSnapshot?: string;
  readonly muscleGroupSnapshot?: string;
  readonly equipmentSnapshot?: string;
  readonly loadModalitySnapshot?: LoadModality;
  readonly defaultUnitSnapshot?: LoadUnit;
  readonly displayOrder: number;
  readonly notes: string | null;
  readonly sets: readonly TemplateSetDraft[];
}

/** Estado completo do formulário de criação/edição de modelo (`MOD-02` / `MOD-05`). */
export interface TemplateBuilderDraft {
  readonly templateId?: string;
  readonly title: string;
  readonly notes: string | null;
  readonly exercises: readonly TemplateExerciseDraft[];
}

/** Resumo exibido na Biblioteca de Modelos (`MOD-03`). */
export interface TemplateLibrarySummary {
  readonly template: WorkoutTemplate;
  readonly exerciseCount: number;
  readonly totalPlannedSets: number;
  readonly lastExecutionDate: string | null;
  readonly hasRecordedExecutions: boolean;
}

/** Série exibida no detalhe do modelo mantendo prescrição e última referência separadas (`MOD-04`). */
export interface TemplateDetailSetView {
  readonly set: WorkoutTemplateSet;
  readonly latestReference: TemplateSetLatestReference | null;
}

export interface TemplateDetailExerciseView {
  readonly exercise: WorkoutTemplateExercise;
  readonly sets: readonly TemplateDetailSetView[];
}

/** Visão detalhada de um modelo com referências de desempenho somente leitura. */
export interface TemplateDetailView {
  readonly template: WorkoutTemplate;
  readonly exercises: readonly TemplateDetailExerciseView[];
  readonly totalPlannedSets: number;
  readonly lastExecutionDate: string | null;
  readonly hasRecordedExecutions: boolean;
}

/** Resultado determinístico da comparação entre modelo persistido e rascunho editado (`MOD-05`). */
export interface TemplateVersionDiff {
  readonly titleChanged: boolean;
  readonly exercisesAdded: number;
  readonly exercisesRemoved: number;
  readonly exercisesReordered: boolean;
  readonly setsAdded: number;
  readonly setsRemoved: number;
  readonly setsReordered: boolean;
  readonly prescriptionChanged: boolean;
  readonly hasStructuralChange: boolean;
  readonly requiresVersionIncrement: boolean;
  readonly keptTemplateExerciseIds: readonly string[];
  readonly removedTemplateExerciseIds: readonly string[];
  readonly keptTemplateSetIds: readonly string[];
  readonly removedTemplateSetIds: readonly string[];
}
