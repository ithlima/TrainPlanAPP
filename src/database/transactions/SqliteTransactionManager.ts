import { createErrorMappingExecutor } from '../errors';
import type { SqlBindValue, SqlDatabaseDriver, SqlExecutor } from '../types';

/** Executor vinculado a uma transação ativa, capaz de abrir transações aninhadas (SAVEPOINT). */
export interface TransactionalSqlExecutor extends SqlExecutor {
  savepoint<T>(work: (tx: TransactionalSqlExecutor) => Promise<T>): Promise<T>;
}

/**
 * Executa `work` atomicamente: dentro de uma transação existente usa SAVEPOINT; fora dela abre
 * uma transação `BEGIN IMMEDIATE` nova. Usado pelos repositórios em operações multi-comando.
 */
export type AtomicRunner = <T>(work: (executor: SqlExecutor) => Promise<T>) => Promise<T>;

/**
 * Unidade de trabalho SQLite (TRANSACTIONAL_OPERATIONS §1):
 * - raiz: `BEGIN IMMEDIATE ... COMMIT` / `ROLLBACK`;
 * - aninhada: `SAVEPOINT sp_n ... RELEASE` / `ROLLBACK TO sp_n`.
 * Todos os executores expostos convertem falhas do driver em `AppError`.
 */
export class SqliteTransactionManager {
  public readonly executor: SqlExecutor;
  private savepointCounter = 0;

  constructor(private readonly driver: SqlDatabaseDriver) {
    this.executor = createErrorMappingExecutor(driver);
  }

  runInTransaction<T>(work: (tx: TransactionalSqlExecutor) => Promise<T>): Promise<T> {
    return this.driver.withImmediateTransaction(async (rawTx) => {
      const tx = this.createTransactionalExecutor(createErrorMappingExecutor(rawTx));
      return work(tx);
    });
  }

  /** Runner atômico para o executor raiz (abre transação própria). */
  readonly rootAtomic: AtomicRunner = <T>(work: (executor: SqlExecutor) => Promise<T>) =>
    this.runInTransaction((tx) => work(tx));

  createTransactionalExecutor(base: SqlExecutor): TransactionalSqlExecutor {
    const savepoint = async <T>(work: (tx: TransactionalSqlExecutor) => Promise<T>): Promise<T> => {
      this.savepointCounter += 1;
      const name = `sp_${this.savepointCounter}`;
      await base.exec(`SAVEPOINT ${name};`);
      try {
        const result = await work(transactional);
        await base.exec(`RELEASE SAVEPOINT ${name};`);
        return result;
      } catch (error) {
        await base.exec(`ROLLBACK TO SAVEPOINT ${name};`);
        await base.exec(`RELEASE SAVEPOINT ${name};`);
        throw error;
      }
    };
    const transactional: TransactionalSqlExecutor = {
      exec: (sql: string) => base.exec(sql),
      run: (sql: string, params?: readonly SqlBindValue[]) => base.run(sql, params),
      getFirst: <TRow>(sql: string, params?: readonly SqlBindValue[]) =>
        base.getFirst<TRow>(sql, params),
      getAll: <TRow>(sql: string, params?: readonly SqlBindValue[]) =>
        base.getAll<TRow>(sql, params),
      savepoint,
    };
    return transactional;
  }
}
