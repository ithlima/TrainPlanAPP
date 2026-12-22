import {
  BACKUP_APP_ID,
  BACKUP_COLLECTION_NAMES,
  CURRENT_BACKUP_VERSION,
  CURRENT_SCHEMA_VERSION,
  createAppError,
  isAppError,
} from '@/domain';
import type {
  BackupCollectionImportSummary,
  BackupCollectionName,
  BackupCollections,
  BackupEnvelope,
  BackupImportOptions,
  BackupImportReport,
  CsvExportDataset,
  CsvExportResult,
  JsonBackupExportResult,
  SessionExercise,
  SessionSet,
  UnitOfWork,
  WorkoutSession,
} from '@/domain';
import { nowIsoTimestamp, serializeCsv, sha256Hex, stableStringify } from '@/utils';
import type { CsvCellValue } from '@/utils';

import {
  canonicalizeBackupData,
  computeBackupCounts,
  computeBackupIntegrityHash,
  parseAndValidateBackupJson,
} from './BackupValidator';

interface MutableCollectionSummary {
  inserted: number;
  skippedExisting: number;
  remapped: number;
}

function createEmptySummaries(): Record<BackupCollectionName, MutableCollectionSummary> {
  return {
    exercises: { inserted: 0, skippedExisting: 0, remapped: 0 },
    workoutTemplates: { inserted: 0, skippedExisting: 0, remapped: 0 },
    workoutTemplateExercises: { inserted: 0, skippedExisting: 0, remapped: 0 },
    workoutTemplateSets: { inserted: 0, skippedExisting: 0, remapped: 0 },
    templateSetLatestReferences: { inserted: 0, skippedExisting: 0, remapped: 0 },
    workoutSessions: { inserted: 0, skippedExisting: 0, remapped: 0 },
    sessionExercises: { inserted: 0, skippedExisting: 0, remapped: 0 },
    sessionSets: { inserted: 0, skippedExisting: 0, remapped: 0 },
    weeklySchedules: { inserted: 0, skippedExisting: 0, remapped: 0 },
    calendarDayOverrides: { inserted: 0, skippedExisting: 0, remapped: 0 },
    exerciseProgressionSettings: { inserted: 0, skippedExisting: 0, remapped: 0 },
  };
}

/**
 * Assinatura canônica de uma sessão concluída para deduplicação em `MERGE` (TX-10).
 * Combina data civil, timestamp de check-in, modelo de origem e digest das séries executadas.
 */
function buildCompletedSessionSignature(
  session: WorkoutSession,
  exercises: readonly SessionExercise[],
  sets: readonly SessionSet[],
): string {
  const exerciseById = new Map<string, SessionExercise>();
  for (const exercise of exercises) {
    if (exercise.sessionId === session.id && exercise.deletedAt === null) {
      exerciseById.set(exercise.id, exercise);
    }
  }
  const canonicalSets = sets
    .filter((set) => set.deletedAt === null && exerciseById.has(set.sessionExerciseId))
    .map((set) => {
      const exercise = exerciseById.get(set.sessionExerciseId);
      return {
        exerciseOrder: exercise?.displayOrder ?? 0,
        exerciseName: exercise?.exerciseNameSnapshot ?? '',
        setNumber: set.setNumber,
        executedLoad: set.executedLoad,
        executedReps: set.executedReps,
        loadUnit: set.loadUnit,
        completionStatus: set.completionStatus,
      };
    })
    .sort((a, b) => a.exerciseOrder - b.exerciseOrder || a.setNumber - b.setNumber);

  return sha256Hex(
    stableStringify({
      sessionDate: session.sessionDate,
      completedAt: session.completedAt,
      sourceTemplateId: session.sourceTemplateId,
      sets: canonicalSets,
    }),
  );
}

/**
 * Serviço local de backup JSON versionado e exportação CSV (Spec 009 / TX-10).
 * 100% offline, gratuito e sem SQL inline.
 */
export class BackupService {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly clock: () => string = nowIsoTimestamp,
  ) {}

  async exportJsonBackup(): Promise<JsonBackupExportResult> {
    const exportedAt = this.clock();

    const envelope = await this.unitOfWork.runInTransaction(async ({ repositories }) => {
      await repositories.maintenance.assertQuickCheck();
      await repositories.maintenance.assertForeignKeys();
      const schemaVersion = await repositories.maintenance.getSchemaVersion();

      const data: BackupCollections = canonicalizeBackupData({
        exercises: await repositories.exercises.listAllRecords(),
        workoutTemplates: await repositories.workoutTemplates.listAllRecords(),
        workoutTemplateExercises: await repositories.workoutTemplateExercises.listAllRecords(),
        workoutTemplateSets: await repositories.workoutTemplateSets.listAllRecords(),
        templateSetLatestReferences: await repositories.latestReferences.listAllRecords(),
        workoutSessions: await repositories.workoutSessions.listAllRecords(),
        sessionExercises: await repositories.sessionExercises.listAllRecords(),
        sessionSets: await repositories.sessionSets.listAllRecords(),
        weeklySchedules: await repositories.weeklySchedules.listAllRecords(),
        calendarDayOverrides: await repositories.calendarDayOverrides.listAllRecords(),
        exerciseProgressionSettings:
          await repositories.exerciseProgressionSettings.listAllRecords(),
      });

      const counts = computeBackupCounts(data);
      const integrityHash = computeBackupIntegrityHash(data);

      const built: BackupEnvelope = {
        app: BACKUP_APP_ID,
        backupVersion: CURRENT_BACKUP_VERSION,
        schemaVersion,
        exportedAt,
        counts,
        integrityHash,
        data,
      };

      await repositories.backupAuditLogs.record({
        operationType: 'EXPORT_JSON',
        backupVersion: CURRENT_BACKUP_VERSION,
        schemaVersion,
        integrityHash,
        recordsSummary: counts,
        status: 'SUCCESS',
        errorCode: null,
      });

      return built;
    });

    const dateTag = exportedAt.slice(0, 10);
    return {
      fileName: `acadmarjor-backup-${dateTag}.json`,
      mimeType: 'application/json',
      envelope,
      content: JSON.stringify(envelope, null, 2),
    };
  }

  /** Exportação CSV analítica (RFC 4180 + neutralização anti-injection). Não substitui o backup JSON. */
  async exportCsv(dataset: CsvExportDataset): Promise<CsvExportResult> {
    const exportedAt = this.clock();
    const dateTag = exportedAt.slice(0, 10);

    const result = await this.unitOfWork.runInTransaction(async ({ repositories }) => {
      const schemaVersion = await repositories.maintenance.getSchemaVersion();
      let headers: readonly string[];
      let rows: readonly (readonly CsvCellValue[])[];

      if (dataset === 'session_sets_history') {
        headers = [
          'session_id',
          'session_date',
          'local_start_time',
          'completed_at',
          'workout_title',
          'creation_type',
          'exercise_order',
          'exercise_name',
          'muscle_group',
          'equipment',
          'set_number',
          'executed_load',
          'executed_reps',
          'load_unit',
          'planned_load',
          'planned_reps',
          'planned_source',
        ];
        const sessions = (await repositories.workoutSessions.listAllRecords()).filter(
          (session) => session.status === 'COMPLETED' && session.deletedAt === null,
        );
        const sessionById = new Map(sessions.map((session) => [session.id, session]));
        const exercises = (await repositories.sessionExercises.listAllRecords()).filter(
          (exercise) => exercise.deletedAt === null && sessionById.has(exercise.sessionId),
        );
        const exerciseById = new Map(exercises.map((exercise) => [exercise.id, exercise]));
        const completedSets = (await repositories.sessionSets.listAllRecords())
          .filter(
            (set) =>
              set.deletedAt === null &&
              set.completionStatus === 'COMPLETED' &&
              set.executedLoad !== null &&
              set.executedReps !== null &&
              exerciseById.has(set.sessionExerciseId),
          )
          .sort((a, b) => {
            const exA = exerciseById.get(a.sessionExerciseId);
            const exB = exerciseById.get(b.sessionExerciseId);
            const sA = exA ? sessionById.get(exA.sessionId) : undefined;
            const sB = exB ? sessionById.get(exB.sessionId) : undefined;
            const dateCmp = (sA?.sessionDate ?? '').localeCompare(sB?.sessionDate ?? '');
            if (dateCmp !== 0) {
              return dateCmp;
            }
            const exCmp = (exA?.displayOrder ?? 0) - (exB?.displayOrder ?? 0);
            if (exCmp !== 0) {
              return exCmp;
            }
            return a.setNumber - b.setNumber;
          });

        rows = completedSets.map((set) => {
          const exercise = exerciseById.get(set.sessionExerciseId);
          const session = exercise ? sessionById.get(exercise.sessionId) : undefined;
          return [
            session?.id ?? '',
            session?.sessionDate ?? '',
            session?.localStartTime ?? '',
            session?.completedAt ?? '',
            session?.workoutTitleSnapshot ?? '',
            session?.creationType ?? '',
            exercise?.displayOrder ?? '',
            exercise?.exerciseNameSnapshot ?? '',
            exercise?.muscleGroupSnapshot ?? '',
            exercise?.equipmentSnapshot ?? '',
            set.setNumber,
            set.executedLoad,
            set.executedReps,
            set.loadUnit,
            set.plannedLoad,
            set.plannedReps,
            set.plannedSource,
          ];
        });
      } else if (dataset === 'exercises_catalog') {
        headers = [
          'id',
          'name',
          'muscle_group',
          'equipment',
          'load_modality',
          'default_load_unit',
          'status',
          'notes',
        ];
        const exercises = (await repositories.exercises.listAllRecords())
          .filter((item) => item.deletedAt === null)
          .sort((a, b) => a.normalizedName.localeCompare(b.normalizedName));
        rows = exercises.map((item) => [
          item.id,
          item.name,
          item.muscleGroup,
          item.equipment,
          item.loadModality,
          item.defaultLoadUnit,
          item.status,
          item.notes,
        ]);
      } else {
        headers = [
          'template_id',
          'title',
          'structural_version',
          'status',
          'exercise_count',
          'set_count',
          'updated_at',
        ];
        const templates = (await repositories.workoutTemplates.listAllRecords()).filter(
          (item) => item.deletedAt === null,
        );
        const templateExercises = (
          await repositories.workoutTemplateExercises.listAllRecords()
        ).filter((item) => item.deletedAt === null);
        const templateSets = (await repositories.workoutTemplateSets.listAllRecords()).filter(
          (item) => item.deletedAt === null,
        );
        const exCount = new Map<string, number>();
        const exToTemplate = new Map<string, string>();
        for (const ex of templateExercises) {
          exCount.set(ex.templateId, (exCount.get(ex.templateId) ?? 0) + 1);
          exToTemplate.set(ex.id, ex.templateId);
        }
        const setCount = new Map<string, number>();
        for (const set of templateSets) {
          const tId = exToTemplate.get(set.templateExerciseId);
          if (tId) {
            setCount.set(tId, (setCount.get(tId) ?? 0) + 1);
          }
        }
        rows = templates.map((item) => [
          item.id,
          item.title,
          item.structuralVersion,
          item.status,
          exCount.get(item.id) ?? 0,
          setCount.get(item.id) ?? 0,
          item.updatedAt,
        ]);
      }

      const content = serializeCsv(headers, rows);
      await repositories.backupAuditLogs.record({
        operationType: 'EXPORT_CSV',
        backupVersion: CURRENT_BACKUP_VERSION,
        schemaVersion,
        integrityHash: sha256Hex(content),
        recordsSummary: { dataset, rowCount: rows.length },
        status: 'SUCCESS',
        errorCode: null,
      });

      return {
        dataset,
        fileName: `acadmarjor-${dataset}-${dateTag}.csv`,
        mimeType: 'text/csv' as const,
        rowCount: rows.length,
        content,
      };
    });

    return result;
  }

  /**
   * Importação atômica de backup JSON (`MERGE` ou `REPLACE`) conforme TX-10.
   * Validação 100% em memória antes de qualquer escrita; `REPLACE` exige confirmação explícita.
   */
  async importJsonBackup(
    rawJson: string,
    options: BackupImportOptions,
  ): Promise<BackupImportReport> {
    const operationType = options.mode === 'REPLACE' ? 'IMPORT_REPLACE' : 'IMPORT_MERGE';

    // Fase 1: validação integral em memória.
    const validation = parseAndValidateBackupJson(rawJson);
    if (!validation.valid) {
      const firstIssue = validation.issues[0];
      const errorCode = firstIssue?.code ?? 'ERR-BKP-004';
      await this.unitOfWork.repositories.backupAuditLogs.record({
        operationType,
        backupVersion: null,
        schemaVersion: CURRENT_SCHEMA_VERSION,
        integrityHash: null,
        recordsSummary: { issues: validation.issues.length, firstPath: firstIssue?.path ?? '$' },
        status: 'REJECTED',
        errorCode,
      });
      throw createAppError(
        errorCode,
        firstIssue ? `${firstIssue.path}: ${firstIssue.message}` : undefined,
      );
    }

    const { envelope } = validation;

    // Fase 2: confirmação explícita obrigatória antes de operação destrutiva.
    if (options.mode === 'REPLACE' && options.confirmDestructiveReplace !== true) {
      await this.unitOfWork.repositories.backupAuditLogs.record({
        operationType,
        backupVersion: envelope.backupVersion,
        schemaVersion: envelope.schemaVersion,
        integrityHash: envelope.integrityHash,
        recordsSummary: { reason: 'missing_confirmation' },
        status: 'REJECTED',
        errorCode: 'ERR-BKP-CONFIRMATION-REQUIRED',
      });
      throw createAppError('ERR-BKP-CONFIRMATION-REQUIRED');
    }

    // Fase 3: transação única `BEGIN IMMEDIATE`.
    try {
      return await this.unitOfWork.runInTransaction(async ({ repositories }) => {
        const summaries = createEmptySummaries();
        let duplicateSessionSignatures = 0;
        let inProgressConvertedToInterrupted = 0;
        let detachedTemplateLinks = 0;

        if (options.mode === 'REPLACE') {
          await repositories.maintenance.purgeBusinessDataForReplace();

          for (const record of envelope.data.exercises) {
            await repositories.exercises.insertRecord(record);
            summaries.exercises.inserted += 1;
          }
          for (const record of envelope.data.workoutTemplates) {
            await repositories.workoutTemplates.insertRecord(record);
            summaries.workoutTemplates.inserted += 1;
          }
          for (const record of envelope.data.workoutTemplateExercises) {
            await repositories.workoutTemplateExercises.insertRecord(record);
            summaries.workoutTemplateExercises.inserted += 1;
          }
          for (const record of envelope.data.workoutTemplateSets) {
            await repositories.workoutTemplateSets.insertRecord(record);
            summaries.workoutTemplateSets.inserted += 1;
          }
          for (const record of envelope.data.workoutSessions) {
            await repositories.workoutSessions.insertRecord(record);
            summaries.workoutSessions.inserted += 1;
          }
          for (const record of envelope.data.sessionExercises) {
            await repositories.sessionExercises.insertRecord(record);
            summaries.sessionExercises.inserted += 1;
          }
          for (const record of envelope.data.sessionSets) {
            await repositories.sessionSets.insertRecord(record);
            summaries.sessionSets.inserted += 1;
          }
          for (const record of envelope.data.weeklySchedules) {
            await repositories.weeklySchedules.insertRecord(record);
            summaries.weeklySchedules.inserted += 1;
          }
          for (const record of envelope.data.calendarDayOverrides) {
            await repositories.calendarDayOverrides.insertRecord(record);
            summaries.calendarDayOverrides.inserted += 1;
          }
          for (const record of envelope.data.exerciseProgressionSettings) {
            await repositories.exerciseProgressionSettings.insertRecord(record);
            summaries.exerciseProgressionSettings.inserted += 1;
          }
        } else {
          const existingExercises = await repositories.exercises.listAllRecords();
          const existingExerciseIds = new Set(existingExercises.map((item) => item.id));
          const activeExerciseIdByNormalizedName = new Map<string, string>();
          for (const ex of existingExercises) {
            if (ex.status === 'ACTIVE' && ex.deletedAt === null) {
              activeExerciseIdByNormalizedName.set(ex.normalizedName, ex.id);
            }
          }
          const exerciseIdRemap = new Map<string, string>();

          for (const record of envelope.data.exercises) {
            if (existingExerciseIds.has(record.id)) {
              summaries.exercises.skippedExisting += 1;
              continue;
            }
            if (record.status === 'ACTIVE' && record.deletedAt === null) {
              const homonymId = activeExerciseIdByNormalizedName.get(record.normalizedName);
              if (homonymId) {
                exerciseIdRemap.set(record.id, homonymId);
                summaries.exercises.skippedExisting += 1;
                summaries.exercises.remapped += 1;
                continue;
              }
              activeExerciseIdByNormalizedName.set(record.normalizedName, record.id);
            }
            await repositories.exercises.insertRecord(record);
            existingExerciseIds.add(record.id);
            summaries.exercises.inserted += 1;
          }

          const existingTemplates = await repositories.workoutTemplates.listAllRecords();
          const existingTemplateIds = new Set(existingTemplates.map((item) => item.id));
          for (const record of envelope.data.workoutTemplates) {
            if (existingTemplateIds.has(record.id)) {
              summaries.workoutTemplates.skippedExisting += 1;
              continue;
            }
            await repositories.workoutTemplates.insertRecord(record);
            existingTemplateIds.add(record.id);
            summaries.workoutTemplates.inserted += 1;
          }

          const existingTemplateExercises =
            await repositories.workoutTemplateExercises.listAllRecords();
          const existingTemplateExerciseIds = new Set(
            existingTemplateExercises.map((item) => item.id),
          );
          const skippedTemplateExerciseIds = new Set<string>();
          for (const record of envelope.data.workoutTemplateExercises) {
            if (existingTemplateExerciseIds.has(record.id)) {
              summaries.workoutTemplateExercises.skippedExisting += 1;
              continue;
            }
            const resolvedExerciseId = exerciseIdRemap.get(record.exerciseId) ?? record.exerciseId;
            // Evita colisão de ordem caso o modelo já exista localmente.
            const orderCollision = existingTemplateExercises.some(
              (item) =>
                item.templateId === record.templateId &&
                item.displayOrder === record.displayOrder &&
                item.deletedAt === null &&
                record.deletedAt === null,
            );
            if (orderCollision) {
              skippedTemplateExerciseIds.add(record.id);
              summaries.workoutTemplateExercises.skippedExisting += 1;
              continue;
            }
            const toInsert = { ...record, exerciseId: resolvedExerciseId };
            await repositories.workoutTemplateExercises.insertRecord(toInsert);
            existingTemplateExerciseIds.add(record.id);
            existingTemplateExercises.push(toInsert);
            summaries.workoutTemplateExercises.inserted += 1;
          }

          const existingTemplateSets = await repositories.workoutTemplateSets.listAllRecords();
          const existingTemplateSetIds = new Set(existingTemplateSets.map((item) => item.id));
          for (const record of envelope.data.workoutTemplateSets) {
            if (
              existingTemplateSetIds.has(record.id) ||
              skippedTemplateExerciseIds.has(record.templateExerciseId) ||
              !existingTemplateExerciseIds.has(record.templateExerciseId)
            ) {
              summaries.workoutTemplateSets.skippedExisting += 1;
              continue;
            }
            const orderCollision = existingTemplateSets.some(
              (item) =>
                item.templateExerciseId === record.templateExerciseId &&
                item.setOrder === record.setOrder &&
                item.deletedAt === null &&
                record.deletedAt === null,
            );
            if (orderCollision) {
              summaries.workoutTemplateSets.skippedExisting += 1;
              continue;
            }
            await repositories.workoutTemplateSets.insertRecord(record);
            existingTemplateSetIds.add(record.id);
            existingTemplateSets.push(record);
            summaries.workoutTemplateSets.inserted += 1;
          }

          const existingSessions = await repositories.workoutSessions.listAllRecords();
          const existingSessionExercises = await repositories.sessionExercises.listAllRecords();
          const existingSessionSets = await repositories.sessionSets.listAllRecords();

          const existingSessionIds = new Set(existingSessions.map((item) => item.id));
          const completedSignatures = new Set<string>();
          let hasActiveInProgress = existingSessions.some(
            (session) => session.status === 'IN_PROGRESS' && session.deletedAt === null,
          );
          for (const session of existingSessions) {
            if (session.status === 'COMPLETED' && session.deletedAt === null) {
              completedSignatures.add(
                buildCompletedSessionSignature(
                  session,
                  existingSessionExercises,
                  existingSessionSets,
                ),
              );
            }
          }

          const skippedSessionIds = new Set<string>();
          for (const record of envelope.data.workoutSessions) {
            if (existingSessionIds.has(record.id)) {
              skippedSessionIds.add(record.id);
              summaries.workoutSessions.skippedExisting += 1;
              continue;
            }
            if (record.status === 'COMPLETED' && record.deletedAt === null) {
              const signature = buildCompletedSessionSignature(
                record,
                envelope.data.sessionExercises,
                envelope.data.sessionSets,
              );
              if (completedSignatures.has(signature)) {
                skippedSessionIds.add(record.id);
                duplicateSessionSignatures += 1;
                summaries.workoutSessions.skippedExisting += 1;
                continue;
              }
              completedSignatures.add(signature);
            }

            let sessionToInsert = record;
            if (record.status === 'IN_PROGRESS' && record.deletedAt === null) {
              if (hasActiveInProgress) {
                sessionToInsert = { ...record, status: 'INTERRUPTED' };
                inProgressConvertedToInterrupted += 1;
              } else {
                hasActiveInProgress = true;
              }
            }

            await repositories.workoutSessions.insertRecord(sessionToInsert);
            existingSessionIds.add(record.id);
            summaries.workoutSessions.inserted += 1;
          }

          const existingSessionExerciseIds = new Set(
            existingSessionExercises.map((item) => item.id),
          );
          const skippedSessionExerciseIds = new Set<string>();
          for (const record of envelope.data.sessionExercises) {
            if (
              existingSessionExerciseIds.has(record.id) ||
              skippedSessionIds.has(record.sessionId)
            ) {
              skippedSessionExerciseIds.add(record.id);
              summaries.sessionExercises.skippedExisting += 1;
              continue;
            }
            const resolvedExerciseId = exerciseIdRemap.get(record.exerciseId) ?? record.exerciseId;
            let resolvedSourceTemplateExId = record.sourceTemplateExerciseId;
            if (
              resolvedSourceTemplateExId !== null &&
              !existingTemplateExerciseIds.has(resolvedSourceTemplateExId)
            ) {
              resolvedSourceTemplateExId = null;
              detachedTemplateLinks += 1;
            }
            await repositories.sessionExercises.insertRecord({
              ...record,
              exerciseId: resolvedExerciseId,
              sourceTemplateExerciseId: resolvedSourceTemplateExId,
            });
            existingSessionExerciseIds.add(record.id);
            summaries.sessionExercises.inserted += 1;
          }

          const existingSessionSetIds = new Set(existingSessionSets.map((item) => item.id));
          for (const record of envelope.data.sessionSets) {
            if (
              existingSessionSetIds.has(record.id) ||
              skippedSessionExerciseIds.has(record.sessionExerciseId)
            ) {
              summaries.sessionSets.skippedExisting += 1;
              continue;
            }
            let resolvedSourceTemplateSetId = record.sourceTemplateSetId;
            if (
              resolvedSourceTemplateSetId !== null &&
              !existingTemplateSetIds.has(resolvedSourceTemplateSetId)
            ) {
              resolvedSourceTemplateSetId = null;
              detachedTemplateLinks += 1;
            }
            await repositories.sessionSets.insertRecord({
              ...record,
              sourceTemplateSetId: resolvedSourceTemplateSetId,
            });
            existingSessionSetIds.add(record.id);
            summaries.sessionSets.inserted += 1;
          }

          const existingSchedules = await repositories.weeklySchedules.listAllRecords();
          const existingScheduleIds = new Set(existingSchedules.map((item) => item.id));
          for (const record of envelope.data.weeklySchedules) {
            if (existingScheduleIds.has(record.id)) {
              summaries.weeklySchedules.skippedExisting += 1;
              continue;
            }
            await repositories.weeklySchedules.insertRecord(record);
            existingScheduleIds.add(record.id);
            summaries.weeklySchedules.inserted += 1;
          }

          const existingOverrides = await repositories.calendarDayOverrides.listAllRecords();
          const existingOverrideIds = new Set(existingOverrides.map((item) => item.id));
          const activeRestDates = new Set(
            existingOverrides
              .filter((item) => item.overrideType === 'REST_DAY' && item.deletedAt === null)
              .map((item) => item.calendarDate),
          );
          for (const record of envelope.data.calendarDayOverrides) {
            if (existingOverrideIds.has(record.id)) {
              summaries.calendarDayOverrides.skippedExisting += 1;
              continue;
            }
            if (
              record.overrideType === 'REST_DAY' &&
              record.deletedAt === null &&
              activeRestDates.has(record.calendarDate)
            ) {
              summaries.calendarDayOverrides.skippedExisting += 1;
              continue;
            }
            await repositories.calendarDayOverrides.insertRecord(record);
            existingOverrideIds.add(record.id);
            if (record.overrideType === 'REST_DAY' && record.deletedAt === null) {
              activeRestDates.add(record.calendarDate);
            }
            summaries.calendarDayOverrides.inserted += 1;
          }

          const existingProgressionSettings =
            await repositories.exerciseProgressionSettings.listAllRecords();
          const existingProgressionExerciseIds = new Set(
            existingProgressionSettings.map((item) => item.exerciseId),
          );
          for (const record of envelope.data.exerciseProgressionSettings) {
            const resolvedExerciseId = exerciseIdRemap.get(record.exerciseId) ?? record.exerciseId;
            if (existingProgressionExerciseIds.has(resolvedExerciseId)) {
              summaries.exerciseProgressionSettings.skippedExisting += 1;
              continue;
            }
            await repositories.exerciseProgressionSettings.insertRecord({
              ...record,
              exerciseId: resolvedExerciseId,
            });
            existingProgressionExerciseIds.add(resolvedExerciseId);
            summaries.exerciseProgressionSettings.inserted += 1;
          }
        }

        // Reconciliação determinística global de `template_set_latest_references` (TX-06).
        const rebuilt = await repositories.latestReferences.rebuildAll();
        await repositories.maintenance.assertForeignKeys();

        let totalInserted = 0;
        let totalSkipped = 0;
        const readonlyCollections: Record<string, BackupCollectionImportSummary> = {};
        for (const name of BACKUP_COLLECTION_NAMES) {
          const item = summaries[name];
          totalInserted += item.inserted;
          totalSkipped += item.skippedExisting;
          readonlyCollections[name] = { ...item };
        }

        const report: BackupImportReport = {
          mode: options.mode,
          backupVersion: envelope.backupVersion,
          integrityHash: envelope.integrityHash,
          collections: readonlyCollections as Record<
            BackupCollectionName,
            BackupCollectionImportSummary
          >,
          duplicateSessionSignatures,
          inProgressConvertedToInterrupted,
          detachedTemplateLinks,
          totalInserted,
          totalSkipped,
          latestReferencesRebuilt: rebuilt.upserted,
          nothingToImport: options.mode === 'MERGE' && totalInserted === 0,
        };

        await repositories.backupAuditLogs.record({
          operationType,
          backupVersion: envelope.backupVersion,
          schemaVersion: envelope.schemaVersion,
          integrityHash: envelope.integrityHash,
          recordsSummary: {
            totalInserted,
            totalSkipped,
            duplicateSessionSignatures,
            inProgressConvertedToInterrupted,
            latestReferencesRebuilt: rebuilt.upserted,
          },
          status: 'SUCCESS',
          errorCode: report.nothingToImport ? 'ERR-BKP-006' : null,
        });

        return report;
      });
    } catch (error) {
      const errorCode = isAppError(error) ? error.code : 'ERR-INT-001';
      await this.unitOfWork.repositories.backupAuditLogs.record({
        operationType,
        backupVersion: envelope.backupVersion,
        schemaVersion: envelope.schemaVersion,
        integrityHash: envelope.integrityHash,
        recordsSummary: { rolledBack: true },
        status: 'ROLLED_BACK',
        errorCode,
      });
      throw error;
    }
  }
}
