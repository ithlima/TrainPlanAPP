/**
 * Declarações mínimas e estritas (zero `any`) para módulos nativos do Node usados
 * exclusivamente nos helpers de testes de integração (`tests/helpers/**`).
 */
declare module 'node:sqlite' {
  export type NodeSqliteParam = string | number | bigint | Uint8Array | null;

  export interface NodeSqliteRunResult {
    readonly changes: number | bigint;
    readonly lastInsertRowid: number | bigint;
  }

  export interface NodeSqliteStatement {
    run(...params: NodeSqliteParam[]): NodeSqliteRunResult;
    get(...params: NodeSqliteParam[]): Record<string, unknown> | undefined;
    all(...params: NodeSqliteParam[]): Record<string, unknown>[];
  }

  export class DatabaseSync {
    constructor(location: string);
    exec(sql: string): void;
    prepare(sql: string): NodeSqliteStatement;
    close(): void;
  }
}

declare module 'node:fs' {
  export function mkdtempSync(prefix: string): string;
  export function rmSync(path: string, options?: { recursive?: boolean; force?: boolean }): void;
  export function existsSync(path: string): boolean;
  export function readFileSync(path: string, encoding: 'utf8'): string;
}

declare module 'node:os' {
  export function tmpdir(): string;
}

declare module 'node:path' {
  export function join(...paths: string[]): string;
}
