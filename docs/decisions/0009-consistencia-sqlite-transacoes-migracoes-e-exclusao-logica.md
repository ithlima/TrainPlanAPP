# ADR-0009: Consistência SQLite, Transações, Migrações e Exclusão Lógica

- **Status:** Aceito
- **Data:** 2026-12-21

## Contexto

Por padrão, o SQLite desativa `foreign_keys`, não impõe migrações versionadas nem oferece rollback multi-tabela se uma operação falhar no meio. No AcadMarjor, um erro parcial durante Check-in, alteração estrutural de modelo ou restauração de backup destruiria a confiança do usuário no diário.

## Decisão

1. **Pragmas obrigatórios na abertura:** `journal_mode = WAL`, `synchronous = NORMAL`, `foreign_keys = ON`, `busy_timeout = 5000` e `temp_store = MEMORY`. Falha ao ativar `foreign_keys` aborta o boot.
2. **Transações `BEGIN IMMEDIATE`:** todas as operações compostas (`TX-01` a `TX-10`) rodam em `SqliteUnitOfWork`, com `ROLLBACK` total em qualquer erro.
3. **`ON DELETE RESTRICT` + Exclusão Lógica (`deleted_at`):** nenhuma exclusão em cascata pode apagar histórico. Arquivamento de negócio usa `status = 'ARCHIVED'`, e remoções estruturais/descartes usam `deleted_at` com índices únicos parciais (`WHERE deleted_at IS NULL`).
4. **Migrações versionadas e imutáveis:** registradas em `schema_migrations` (com `checksum_sha256`) sincronizadas com `PRAGMA user_version` e validadas por `PRAGMA foreign_key_check`.
5. **Recuperação de falhas:** safety snapshot antes de restauração `REPLACE_ALL`, `PRAGMA quick_check` antes de exportação e capacidade de reconstrução global de `template_set_latest_references` via `TX-06`.

## Consequências

- **Positivas:** integridade referencial garantida pelo próprio motor SQLite, zero estado parcial em falhas/crashes e evolução segura do schema ao longo do tempo.
- **Compromissos:** operações de reordenação dentro de índices `UNIQUE` exigem shift temporário de ordem dentro da transação.
