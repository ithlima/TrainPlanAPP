import { createAppError } from '@/domain';
import type {
  BackupAuditLog,
  BackupAuditLogRepository,
  BackupOperationStatus,
  BackupOperationType,
  NewBackupAuditLogInput,
} from '@/domain';
import { generateUuid } from '@/utils';

import type { RepositoryDeps } from './helpers';

interface BackupAuditLogRow {
  readonly id: string;
  readonly operation_type: BackupOperationType;
  readonly backup_version: string | null;
  readonly schema_version: number;
  readonly integrity_hash: string | null;
  readonly records_summary_json: string;
  readonly status: BackupOperationStatus;
  readonly error_code: string | null;
  readonly created_at: string;
}

function mapRow(row: BackupAuditLogRow): BackupAuditLog {
  return {
    id: row.id,
    operationType: row.operation_type,
    backupVersion: row.backup_version,
    schemaVersion: row.schema_version,
    integrityHash: row.integrity_hash,
    recordsSummaryJson: row.records_summary_json,
    status: row.status,
    errorCode: row.error_code,
    createdAt: row.created_at,
  };
}

export class SqliteBackupAuditLogRepository implements BackupAuditLogRepository {
  constructor(private readonly deps: RepositoryDeps) {}

  async record(input: NewBackupAuditLogInput): Promise<BackupAuditLog> {
    const id = generateUuid();
    const createdAt = this.deps.clock();
    const summaryJson = JSON.stringify(input.recordsSummary);

    await this.deps.executor.run(
      `INSERT INTO backup_audit_logs (
        id, operation_type, backup_version, schema_version, integrity_hash,
        records_summary_json, status, error_code, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        input.operationType,
        input.backupVersion,
        input.schemaVersion,
        input.integrityHash,
        summaryJson,
        input.status,
        input.errorCode,
        createdAt,
      ],
    );

    const row = await this.deps.executor.getFirst<BackupAuditLogRow>(
      `SELECT id, operation_type, backup_version, schema_version, integrity_hash,
              records_summary_json, status, error_code, created_at
       FROM backup_audit_logs WHERE id = ?;`,
      [id],
    );
    if (!row) {
      throw createAppError('ERR-INT-001', 'falha ao reler log de auditoria de backup');
    }
    return mapRow(row);
  }

  async listRecent(limit = 20): Promise<BackupAuditLog[]> {
    const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
    const rows = await this.deps.executor.getAll<BackupAuditLogRow>(
      `SELECT id, operation_type, backup_version, schema_version, integrity_hash,
              records_summary_json, status, error_code, created_at
       FROM backup_audit_logs
       ORDER BY created_at DESC, id DESC
       LIMIT ?;`,
      [safeLimit],
    );
    return rows.map(mapRow);
  }
}
