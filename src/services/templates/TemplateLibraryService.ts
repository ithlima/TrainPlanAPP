import { createAppError } from '@/domain';
import type {
  TemplateDetailView,
  TemplateLibrarySummary,
  UnitOfWork,
  WorkoutTemplate,
  WorkoutTemplateSearchFilter,
  WorkoutTemplateWithStructure,
} from '@/domain';
import { collapseWhitespace, nowIsoTimestamp } from '@/utils';

const COPY_SUFFIX = ' (cópia)';

function buildCopyTitle(originalTitle: string, customTitle?: string): string {
  if (customTitle !== undefined && collapseWhitespace(customTitle).length >= 2) {
    return collapseWhitespace(customTitle).slice(0, 100);
  }
  const base = collapseWhitespace(originalTitle);
  const safeBase = base.length === 0 ? 'Treino' : base;
  const maxBaseLength = 100 - COPY_SUFFIX.length;
  const trimmed =
    safeBase.length > maxBaseLength ? safeBase.slice(0, maxBaseLength).trim() : safeBase;
  return `${trimmed}${COPY_SUFFIX}`;
}

function resolveLastExecutionDate(structure: WorkoutTemplateWithStructure): string | null {
  let latest: string | null = null;
  for (const entry of structure.exercises) {
    for (const setEntry of entry.sets) {
      const execDate = setEntry.latestReference?.executionDate ?? null;
      if (execDate !== null && (latest === null || execDate > latest)) {
        latest = execDate;
      }
    }
  }
  return latest;
}

function currentLocalCivilDate(clock: () => string): string {
  const date = new Date(clock());
  const year = String(date.getFullYear());
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Serviço de aplicação da Biblioteca de Modelos (`MOD-03` e leitura de referências `MOD-04`).
 * Preserva isolamento de histórico, duplicação limpa e arquivamento seguro (`TX-09`).
 */
export class TemplateLibraryService {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly clock: () => string = nowIsoTimestamp,
  ) {}

  async listTemplates(filter?: WorkoutTemplateSearchFilter): Promise<TemplateLibrarySummary[]> {
    const templates = await this.unitOfWork.repositories.workoutTemplates.search(filter);
    const summaries: TemplateLibrarySummary[] = [];

    for (const template of templates) {
      const structure = await this.unitOfWork.repositories.workoutTemplates.findWithStructureById(
        template.id,
      );
      if (!structure) {
        continue;
      }
      const totalPlannedSets = structure.exercises.reduce(
        (acc, entry) => acc + entry.sets.length,
        0,
      );
      const lastExecutionDate = resolveLastExecutionDate(structure);
      summaries.push({
        template: structure.template,
        exerciseCount: structure.exercises.length,
        totalPlannedSets,
        lastExecutionDate,
        hasRecordedExecutions: lastExecutionDate !== null,
      });
    }

    return summaries;
  }

  async getTemplateDetails(templateId: string): Promise<TemplateDetailView | null> {
    const structure =
      await this.unitOfWork.repositories.workoutTemplates.findWithStructureById(templateId);
    if (!structure) {
      return null;
    }
    const totalPlannedSets = structure.exercises.reduce((acc, entry) => acc + entry.sets.length, 0);
    const lastExecutionDate = resolveLastExecutionDate(structure);

    return {
      template: structure.template,
      exercises: structure.exercises.map((entry) => ({
        exercise: entry.exercise,
        sets: entry.sets.map((setEntry) => ({
          set: setEntry.set,
          latestReference: setEntry.latestReference,
        })),
      })),
      totalPlannedSets,
      lastExecutionDate,
      hasRecordedExecutions: lastExecutionDate !== null,
    };
  }

  /**
   * Duplicação limpa (`RN-M03-03`): novos UUIDs, sufixo `(cópia)`, prescrição inicial copiada
   * e ZERO histórico ou `TemplateSetLatestReference` herdada.
   */
  async duplicateTemplate(
    templateId: string,
    customTitle?: string,
  ): Promise<WorkoutTemplateWithStructure> {
    return this.unitOfWork.runInTransaction(async ({ repositories }) => {
      const source = await repositories.workoutTemplates.findWithStructureById(templateId);
      if (!source) {
        throw createAppError('ERR-DOM-NOT-FOUND', 'modelo de treino');
      }

      const copy = await repositories.workoutTemplates.create({
        title: buildCopyTitle(source.template.title, customTitle),
        status: 'DRAFT',
        notes: source.template.notes,
      });

      const opts = { confirmStructuralChange: true, skipVersionBump: true };
      for (const entry of source.exercises) {
        const copyExercise = await repositories.workoutTemplateExercises.add(
          {
            templateId: copy.id,
            exerciseId: entry.exercise.exerciseId,
            notes: entry.exercise.notes,
          },
          opts,
        );
        for (const setEntry of entry.sets) {
          await repositories.workoutTemplateSets.add(
            {
              templateExerciseId: copyExercise.id,
              initialLoad: setEntry.set.initialLoad,
              initialReps: setEntry.set.initialReps,
              loadUnit: setEntry.set.loadUnit,
            },
            opts,
          );
        }
      }

      const isActivatable =
        source.exercises.length > 0 && source.exercises.every((entry) => entry.sets.length > 0);
      if (isActivatable) {
        await repositories.workoutTemplates.activate(copy.id);
      }

      const full = await repositories.workoutTemplates.findWithStructureById(copy.id);
      if (!full) {
        throw createAppError('ERR-INT-001', 'falha ao carregar modelo duplicado');
      }
      return full;
    });
  }

  /** Arquivamento seguro (`TX-09`): encerra regras semanais e exceções futuras sem tocar histórico. */
  async archiveTemplate(templateId: string, todayLocalDate?: string): Promise<WorkoutTemplate> {
    const referenceDate = todayLocalDate ?? currentLocalCivilDate(this.clock);
    return this.unitOfWork.runInTransaction(async ({ repositories }) => {
      const archived = await repositories.workoutTemplates.archive(templateId);
      await repositories.weeklySchedules.deactivateByTemplate(templateId);
      await repositories.calendarDayOverrides.softDeleteFutureByTemplate(templateId, referenceDate);
      return archived;
    });
  }

  async unarchiveTemplate(templateId: string): Promise<WorkoutTemplate> {
    return this.unitOfWork.repositories.workoutTemplates.unarchive(templateId);
  }

  async discardDraft(templateId: string): Promise<void> {
    await this.unitOfWork.repositories.workoutTemplates.softDeleteDraft(templateId);
  }
}
