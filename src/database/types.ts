/**
 * Abstrações mínimas do driver SQLite. Permitem usar `expo-sqlite` no dispositivo e
 * um driver SQLite real (node:sqlite) nos testes de integração, sem mocks de SQL.
 */

export type SqlBindValue = string | number | null;

export interface SqlRunResult {
  readonly changes: number;
  readonly lastInsertRowId: number;
}

export interface SqlExecutor {
  /** Executa um ou mais comandos SQL sem parâmetros (DDL, PRAGMA, controle transacional). */
  exec(sql: string): Promise<void>;
  run(sql: string, params?: readonly SqlBindValue[]): Promise<SqlRunResult>;
  getFirst<TRow>(sql: string, params?: readonly SqlBindValue[]): Promise<TRow | null>;
  getAll<TRow>(sql: string, params?: readonly SqlBindValue[]): Promise<TRow[]>;
}

export interface SqlDatabaseDriver extends SqlExecutor {
  /**
   * Executa `work` dentro de `BEGIN IMMEDIATE ... COMMIT` na MESMA conexão (com PRAGMAs ativos),
   * serializando outros acessos até o término. Em falha executa `ROLLBACK` e propaga o erro.
   */
  withImmediateTransaction<T>(work: (tx: SqlExecutor) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export interface MigrationDefinition {
  readonly version: number;
  readonly name: string;
  readonly sql: string;
}

export interface AppliedMigration {
  readonly version: number;
  readonly name: string;
  readonly checksumSha256: string;
  readonly executionTimeMs: number;
}

export type Clock = () => string;
