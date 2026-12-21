import type {
  LoadUnit,
  ReferenceReconciliationReport,
  TemplateSetLatestReference,
  TemplateSetLatestReferenceRepository,
} from '@/domain';

import type { RepositoryDeps } from './helpers';

interface LatestReferenceRow {
  readonly template_set_id: string;
  readonly latest_load: number;
  readonly latest_reps: number;
  readonly load_unit: LoadUnit;
  readonly execution_date: string;
  readonly executed_at: string;
  readonly source_session_id: string;
  readonly source_session_set_id: string;
  readonly updated_at: string;
}

interface CanonicalWinnerRow {
  readonly source_session_set_id: string;
  readonly source_session_id: string;
  readonly execution_date: string;
  readonly executed_at: string;
  readonly latest_load: number;
  readonly latest_reps: number;
  readonly load_unit: LoadUnit;
}

function mapRow(row: LatestReferenceRow): TemplateSetLatestReference {
  return {
    templateSetId: row.template_set_id,
    latestLoad: row.latest_load,
    latestReps: row.latest_reps,
    loadUnit: row.load_unit,
    executionDate: row.execution_date,
    executedAt: row.executed_at,
    sourceSessionId: row.source_session_id,
    sourceSessionSetId: row.source_session_set_id,
    updatedAt: row.updated_at,
  };
}

/**
 * Query SQL canônica TX-06 (docs/TRANSACTIONAL_OPERATIONS.md).
 * Seleciona a execução COMPLETED cronologicamente mais recente (nunca IN_PROGRESS/INTERRUPTED).
 */
const CANONICAL_WINNER_SQL = `
SELECT
  ss.id                AS source_session_set_id,
  ws.id                AS source_session_id,
  ws.session_date      AS execution_date,
  ws.completed_at      AS executed_at,
  ss.executed_load     AS latest_load,
  ss.executed_reps     AS latest_reps,
  ss.load_unit         AS load_unit
FROM session_sets ss
INNER JOIN session_exercises se
  ON se.id = ss.session_exercise_id
INNER JOIN workout_sessions ws
  ON ws.id = se.session_id
WHERE ss.source_template_set_id = ?
  AND ss.completion_status = 'COMPLETED'
  AND ss.deleted_at IS NULL
  AND se.deleted_at IS NULL
  AND ws.status = 'COMPLETED'
  AND ws.deleted_at IS NULL
  AND ss.executed_load IS NOT NULL
  AND ss.executed_reps IS NOT NULL
ORDER BY
  ws.session_date DESC,
  ws.completed_at DESC,
  ws.started_at DESC,
  ss.updated_at DESC,
  ss.id DESC
LIMIT 1;
`;

const SELECT_COLUMNS = `
  template_set_id, latest_load, latest_reps, load_unit, execution_date,
  executed_at, source_session_id, source_session_set_id, updated_at
`;

export class SqliteTemplateSetLatestReferenceRepository implements TemplateSetLatestReferenceRepository {
  constructor(private readonly deps: RepositoryDeps) {}

  async findByTemplateSetId(templateSetId: string): Promise<TemplateSetLatestReference | null> {
    const row = await this.deps.executor.getFirst<LatestReferenceRow>(
      `SELECT ${SELECT_COLUMNS} FROM template_set_latest_references WHERE template_set_id = ?;`,
      [templateSetId],
    );
    return row ? mapRow(row) : null;
  }

  async listByTemplate(templateId: string): Promise<TemplateSetLatestReference[]> {
    const rows = await this.deps.executor.getAll<LatestReferenceRow>(
      `SELECT r.template_set_id, r.latest_load, r.latest_reps, r.load_unit, r.execution_date,
              r.executed_at, r.source_session_id, r.source_session_set_id, r.updated_at
       FROM template_set_latest_references r
       INNER JOIN workout_template_sets wts ON wts.id = r.template_set_id
       INNER JOIN workout_template_exercises wte ON wte.id = wts.template_exercise_id
       WHERE wte.template_id = ? AND wte.deleted_at IS NULL AND wts.deleted_at IS NULL
       ORDER BY wte.display_order ASC, wts.set_order ASC;`,
      [templateId],
    );
    return rows.map(mapRow);
  }

  async reconcileForTemplateSets(
    templateSetIds: readonly string[],
  ): Promise<ReferenceReconciliationReport> {
    const uniqueIds = Array.from(new Set(templateSetIds));
    if (uniqueIds.length === 0) {
      return { upserted: 0, removed: 0 };
    }

    return this.deps.atomic(async (tx) => {
      let upserted = 0;
      let removed = 0;
      const now = this.deps.clock();

      for (const templateSetId of uniqueIds) {
        const templateSet = await tx.getFirst<{ deleted_at: string | null }>(
          'SELECT deleted_at FROM workout_template_sets WHERE id = ?;',
          [templateSetId],
        );

        if (!templateSet || templateSet.deleted_at !== null) {
          const delResult = await tx.run(
            'DELETE FROM template_set_latest_references WHERE template_set_id = ?;',
            [templateSetId],
          );
          removed += delResult.changes;
          continue;
        }

        const winner = await tx.getFirst<CanonicalWinnerRow>(CANONICAL_WINNER_SQL, [templateSetId]);
        if (!winner) {
          const delResult = await tx.run(
            'DELETE FROM template_set_latest_references WHERE template_set_id = ?;',
            [templateSetId],
          );
          removed += delResult.changes;
          continue;
        }

        await tx.run(
          `INSERT INTO template_set_latest_references (
            template_set_id, latest_load, latest_reps, load_unit, execution_date,
            executed_at, source_session_id, source_session_set_id, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(template_set_id) DO UPDATE SET
            latest_load = excluded.latest_load,
            latest_reps = excluded.latest_reps,
            load_unit = excluded.load_unit,
            execution_date = excluded.execution_date,
            executed_at = excluded.executed_at,
            source_session_id = excluded.source_session_id,
            source_session_set_id = excluded.source_session_set_id,
            updated_at = excluded.updated_at;`,
          [
            templateSetId,
            winner.latest_load,
            winner.latest_reps,
            winner.load_unit,
            winner.execution_date,
            winner.executed_at,
            winner.source_session_id,
            winner.source_session_set_id,
            now,
          ],
        );
        upserted += 1;
      }

      return { upserted, removed };
    });
  }

  async rebuildAll(): Promise<ReferenceReconciliationReport> {
    return this.deps.atomic(async (tx) => {
      const removedResult = await tx.run('DELETE FROM template_set_latest_references;');
      const activeSets = await tx.getAll<{ id: string }>(
        'SELECT id FROM workout_template_sets WHERE deleted_at IS NULL ORDER BY id ASC;',
      );
      let upserted = 0;
      const now = this.deps.clock();

      for (const item of activeSets) {
        const winner = await tx.getFirst<CanonicalWinnerRow>(CANONICAL_WINNER_SQL, [item.id]);
        if (!winner) {
          continue;
        }
        await tx.run(
          `INSERT INTO template_set_latest_references (
            template_set_id, latest_load, latest_reps, load_unit, execution_date,
            executed_at, source_session_id, source_session_set_id, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            item.id,
            winner.latest_load,
            winner.latest_reps,
            winner.load_unit,
            winner.execution_date,
            winner.executed_at,
            winner.source_session_id,
            winner.source_session_set_id,
            now,
          ],
        );
        upserted += 1;
      }

      return { upserted, removed: removedResult.changes };
    });
  }

  async listAllRecords(): Promise<TemplateSetLatestReference[]> {
    const rows = await this.deps.executor.getAll<LatestReferenceRow>(
      `SELECT ${SELECT_COLUMNS} FROM template_set_latest_references ORDER BY template_set_id ASC;`,
    );
    return rows.map(mapRow);
  }
}
