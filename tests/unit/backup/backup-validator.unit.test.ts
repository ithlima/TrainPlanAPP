import { BACKUP_APP_ID, CURRENT_BACKUP_VERSION, CURRENT_SCHEMA_VERSION } from '@/domain';
import type { BackupCollections, BackupEnvelope } from '@/domain';
import {
  computeBackupCounts,
  computeBackupIntegrityHash,
  parseAndValidateBackupJson,
} from '@/services';

function createSampleCollections(): BackupCollections {
  const now = '2026-12-21T10:00:00.000Z';
  return {
    exercises: [
      {
        id: 'ex-1',
        name: 'Búlgaro',
        normalizedName: 'bulgaro',
        muscleGroup: 'Quadríceps',
        equipment: 'Halter',
        loadModality: 'EXTERNAL_UNILATERAL',
        defaultLoadUnit: 'kg',
        status: 'ACTIVE',
        notes: null,
        createdAt: now,
        updatedAt: now,
        archivedAt: null,
        deletedAt: null,
      },
    ],
    workoutTemplates: [
      {
        id: 'tpl-1',
        title: 'Treino 1 — Quadríceps',
        structuralVersion: 1,
        status: 'ACTIVE',
        createdFromSessionId: null,
        notes: null,
        createdAt: now,
        updatedAt: now,
        archivedAt: null,
        deletedAt: null,
      },
    ],
    workoutTemplateExercises: [
      {
        id: 'tple-1',
        templateId: 'tpl-1',
        exerciseId: 'ex-1',
        exerciseNameSnapshot: 'Búlgaro',
        muscleGroupSnapshot: 'Quadríceps',
        equipmentSnapshot: 'Halter',
        loadModalitySnapshot: 'EXTERNAL_UNILATERAL',
        defaultUnitSnapshot: 'kg',
        displayOrder: 1,
        notes: null,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      },
    ],
    workoutTemplateSets: [
      {
        id: 'tpls-1',
        templateExerciseId: 'tple-1',
        setOrder: 1,
        initialLoad: 10,
        initialReps: 12,
        loadUnit: 'kg',
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      },
    ],
    templateSetLatestReferences: [],
    workoutSessions: [],
    sessionExercises: [],
    sessionSets: [],
    weeklySchedules: [],
    calendarDayOverrides: [],
    exerciseProgressionSettings: [],
  };
}

function buildValidEnvelope(data: BackupCollections = createSampleCollections()): BackupEnvelope {
  return {
    app: BACKUP_APP_ID,
    backupVersion: CURRENT_BACKUP_VERSION,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: '2026-12-21T10:05:00.000Z',
    counts: computeBackupCounts(data),
    integrityHash: computeBackupIntegrityHash(data),
    data,
  };
}

describe('BackupValidator', () => {
  it('aprova um envelope válido e gera hash determinístico', () => {
    const data = createSampleCollections();
    const reversed: BackupCollections = { ...data, exercises: [...data.exercises].reverse() };
    expect(computeBackupIntegrityHash(data)).toBe(computeBackupIntegrityHash(reversed));

    const result = parseAndValidateBackupJson(JSON.stringify(buildValidEnvelope(data)));
    expect(result.valid).toBe(true);
  });

  it('aceita backup retrocompatível schemaVersion=1 sem exerciseProgressionSettings', () => {
    const data = createSampleCollections();
    const v1Data = {
      exercises: data.exercises,
      workoutTemplates: data.workoutTemplates,
      workoutTemplateExercises: data.workoutTemplateExercises,
      workoutTemplateSets: data.workoutTemplateSets,
      templateSetLatestReferences: data.templateSetLatestReferences,
      workoutSessions: data.workoutSessions,
      sessionExercises: data.sessionExercises,
      sessionSets: data.sessionSets,
      weeklySchedules: data.weeklySchedules,
      calendarDayOverrides: data.calendarDayOverrides,
    };
    const v1Envelope = {
      app: BACKUP_APP_ID,
      backupVersion: CURRENT_BACKUP_VERSION,
      schemaVersion: 1,
      exportedAt: '2026-12-21T10:05:00.000Z',
      counts: {
        exercises: 1,
        workoutTemplates: 1,
        workoutTemplateExercises: 1,
        workoutTemplateSets: 1,
        templateSetLatestReferences: 0,
        workoutSessions: 0,
        sessionExercises: 0,
        sessionSets: 0,
        weeklySchedules: 0,
        calendarDayOverrides: 0,
      },
      integrityHash: computeBackupIntegrityHash(data, 1),
      data: v1Data,
    };
    const result = parseAndValidateBackupJson(JSON.stringify(v1Envelope));
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.envelope.data.exerciseProgressionSettings).toEqual([]);
    }
  });

  it('aceita backup legado com app "AcadMarjor" por retrocompatibilidade', () => {
    const legacyEnvelope = { ...buildValidEnvelope(), app: 'AcadMarjor' };
    const result = parseAndValidateBackupJson(JSON.stringify(legacyEnvelope));
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.envelope.app).toBe('EvoluSet');
    }
  });

  it('rejeita JSON malformado com ERR-BKP-001', () => {
    const result = parseAndValidateBackupJson('{ "app": "EvoluSet" ');
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.issues[0]?.code).toBe('ERR-BKP-001');
    }
  });

  it('rejeita aplicativo ou versão incompatível com ERR-BKP-002', () => {
    const wrongApp = { ...buildValidEnvelope(), app: 'OutroApp' };
    const resApp = parseAndValidateBackupJson(JSON.stringify(wrongApp));
    expect(resApp.valid).toBe(false);
    if (!resApp.valid) {
      expect(resApp.issues[0]?.code).toBe('ERR-BKP-002');
    }

    const wrongSchema = { ...buildValidEnvelope(), schemaVersion: 99 };
    const resSchema = parseAndValidateBackupJson(JSON.stringify(wrongSchema));
    expect(resSchema.valid).toBe(false);
    if (!resSchema.valid) {
      expect(resSchema.issues[0]?.code).toBe('ERR-BKP-002');
    }
  });

  it('rejeita hash ou contagem divergente com ERR-BKP-003', () => {
    const tampered = { ...buildValidEnvelope(), integrityHash: '0'.repeat(64) };
    const result = parseAndValidateBackupJson(JSON.stringify(tampered));
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.issues.some((issue) => issue.code === 'ERR-BKP-003')).toBe(true);
    }
  });

  it('rejeita foreign key interna quebrada e faixa inválida com ERR-BKP-004', () => {
    const data = createSampleCollections();
    const brokenFkData: BackupCollections = {
      ...data,
      workoutTemplateExercises: [
        {
          ...data.workoutTemplateExercises[0]!,
          exerciseId: 'ex-inexistente',
        },
      ],
    };
    const resFk = parseAndValidateBackupJson(JSON.stringify(buildValidEnvelope(brokenFkData)));
    expect(resFk.valid).toBe(false);
    if (!resFk.valid) {
      expect(resFk.issues.some((issue) => issue.code === 'ERR-BKP-004')).toBe(true);
    }

    const badLoadData: BackupCollections = {
      ...data,
      workoutTemplateSets: [
        {
          ...data.workoutTemplateSets[0]!,
          initialLoad: -15,
        },
      ],
    };
    const resLoad = parseAndValidateBackupJson(JSON.stringify(buildValidEnvelope(badLoadData)));
    expect(resLoad.valid).toBe(false);
    if (!resLoad.valid) {
      expect(resLoad.issues.some((issue) => issue.code === 'ERR-BKP-004')).toBe(true);
    }
  });
});
