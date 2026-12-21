import { createAppError, validateExerciseInput } from '@/domain';
import type {
  Exercise,
  ExerciseSearchFilter,
  ExerciseUpdateInput,
  NewExerciseInput,
  UnitOfWork,
} from '@/domain';

/**
 * Serviço de aplicação do Módulo 1 — Exercícios.
 * Valida regras puras e delega persistência ao `ExerciseRepository`.
 * Nunca altera snapshots de sessões históricas já registradas.
 */
export class ExerciseService {
  constructor(private readonly unitOfWork: UnitOfWork) {}

  async createExercise(input: NewExerciseInput): Promise<Exercise> {
    const validation = validateExerciseInput(input);
    if (!validation.ok) {
      throw validation.error;
    }
    return this.unitOfWork.repositories.exercises.create(validation.value);
  }

  async updateExercise(id: string, input: ExerciseUpdateInput): Promise<Exercise> {
    const current = await this.unitOfWork.repositories.exercises.findById(id);
    if (!current || current.deletedAt !== null) {
      throw createAppError('ERR-DOM-NOT-FOUND', 'exercício');
    }
    const validation = validateExerciseInput({
      id: current.id,
      name: input.name ?? current.name,
      muscleGroup: input.muscleGroup ?? current.muscleGroup,
      equipment: input.equipment ?? current.equipment,
      loadModality: input.loadModality ?? current.loadModality,
      defaultLoadUnit: input.defaultLoadUnit ?? current.defaultLoadUnit,
      notes: input.notes !== undefined ? input.notes : current.notes,
    });
    if (!validation.ok) {
      throw validation.error;
    }
    return this.unitOfWork.repositories.exercises.update(id, {
      name: validation.value.name,
      muscleGroup: validation.value.muscleGroup,
      equipment: validation.value.equipment,
      loadModality: validation.value.loadModality,
      defaultLoadUnit: validation.value.defaultLoadUnit,
      notes: validation.value.notes,
    });
  }

  async getExerciseById(id: string): Promise<Exercise | null> {
    const found = await this.unitOfWork.repositories.exercises.findById(id);
    if (!found || found.deletedAt !== null) {
      return null;
    }
    return found;
  }

  async searchExercises(filter?: ExerciseSearchFilter): Promise<Exercise[]> {
    return this.unitOfWork.repositories.exercises.search(filter);
  }

  async archiveExercise(id: string): Promise<Exercise> {
    return this.unitOfWork.repositories.exercises.archive(id);
  }

  async unarchiveExercise(id: string): Promise<Exercise> {
    return this.unitOfWork.repositories.exercises.unarchive(id);
  }
}
