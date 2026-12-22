# DATABASE_SCHEMA — Esquema SQLite Completo e Estratégia de Consistência

> **Projeto:** AcadMarjor
> **Missão:** Missão 003 (especificação) · Missão 006 (migração `0001_initial_schema`) · Missão 010 (migração `0002_exercise_progression_settings`)
> **Status:** Auditado para **`v1.0.0`** na Missão 012 (`src/database/migrations/`, **13 tabelas** e **17 índices**, sendo 7 únicos parciais, `user_version = 2`, `PRAGMA foreign_keys = ON`, `WAL`, `quick_check` e `foreign_key_check` aprovados)
> **Motor:** SQLite via `expo-sqlite` (100% local e offline-first)
> **Documentos relacionados:** [ARCHITECTURE.md](./ARCHITECTURE.md) · [DATA_DICTIONARY.md](./DATA_DICTIONARY.md) · [TRANSACTIONAL_OPERATIONS.md](./TRANSACTIONAL_OPERATIONS.md) · [DIAGRAMS.md](./DIAGRAMS.md) · [ADR-0009](./decisions/0009-consistencia-sqlite-transacoes-migracoes-e-exclusao-logica.md)

---

## 1. Configuração Obrigatória da Conexão (`PRAGMAs`)

Toda abertura da conexão local no módulo `Database` (`src/database/connection/`) deve executar imediatamente, nesta ordem:

```sql
PRAGMA journal_mode = WAL;         -- Concorrência segura de leitura/escrita e melhor durabilidade
PRAGMA synchronous = NORMAL;       -- Equilíbrio ideal entre integridade e performance em WAL
PRAGMA foreign_keys = ON;          -- Integridade referencial obrigatória (desligada por padrão no SQLite)
PRAGMA busy_timeout = 5000;        -- Aguarda até 5s em caso de lock transitório
PRAGMA temp_store = MEMORY;        -- Ordenações/índices temporários rápidos em memória
```

> **Invariante de inicialização:** se `PRAGMA foreign_keys` não retornar `1`, a camada `Database` deve abortar a inicialização e registrar erro de integridade (`ERR-INT-001`).

---

## 2. DDL Completo da Migração Inicial (`0001_initial_schema`)

```sql
-- ============================================================================
-- MIGRAÇÃO 0001 — ESQUEMA INICIAL COMPLETO DO ACADMARJOR
-- ============================================================================

-- 12. Controle de migrações versionadas
CREATE TABLE IF NOT EXISTS schema_migrations (
  version           INTEGER PRIMARY KEY CHECK (version >= 1),
  name              TEXT    NOT NULL UNIQUE,
  checksum_sha256   TEXT    NOT NULL,
  applied_at        TEXT    NOT NULL,
  execution_time_ms INTEGER NOT NULL CHECK (execution_time_ms >= 0)
);

-- 1. Exercise — Catálogo aberto de exercícios
CREATE TABLE IF NOT EXISTS exercises (
  id                TEXT PRIMARY KEY,
  name              TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 2 AND 80),
  normalized_name   TEXT NOT NULL CHECK (length(trim(normalized_name)) BETWEEN 2 AND 80),
  muscle_group      TEXT NOT NULL CHECK (length(trim(muscle_group)) BETWEEN 2 AND 50),
  equipment         TEXT NOT NULL CHECK (length(trim(equipment)) BETWEEN 2 AND 50),
  load_modality     TEXT NOT NULL CHECK (load_modality IN (
                      'EXTERNAL_TOTAL',
                      'EXTERNAL_UNILATERAL',
                      'BODYWEIGHT',
                      'BODYWEIGHT_PLUS_LOAD',
                      'ASSISTED'
                    )),
  default_load_unit TEXT NOT NULL DEFAULT 'kg' CHECK (default_load_unit IN ('kg', 'lb')),
  status            TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ARCHIVED')),
  notes             TEXT NULL CHECK (notes IS NULL OR length(notes) <= 500),
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  archived_at       TEXT NULL,
  deleted_at        TEXT NULL,
  CHECK (status != 'ARCHIVED' OR archived_at IS NOT NULL)
);

-- 2. WorkoutTemplate — Modelos reutilizáveis de treino
CREATE TABLE IF NOT EXISTS workout_templates (
  id                      TEXT    PRIMARY KEY,
  title                   TEXT    NOT NULL CHECK (length(trim(title)) BETWEEN 0 AND 100),
  structural_version      INTEGER NOT NULL DEFAULT 1 CHECK (structural_version >= 1),
  status                  TEXT    NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'ACTIVE', 'ARCHIVED')),
  created_from_session_id TEXT    NULL,
  notes                   TEXT    NULL CHECK (notes IS NULL OR length(notes) <= 500),
  created_at              TEXT    NOT NULL,
  updated_at              TEXT    NOT NULL,
  archived_at             TEXT    NULL,
  deleted_at              TEXT    NULL,
  CHECK (status = 'DRAFT' OR length(trim(title)) >= 2),
  CHECK (status != 'ARCHIVED' OR archived_at IS NOT NULL)
);

-- 3. WorkoutTemplateExercise — Exercícios do modelo (ID estável + fotografia)
CREATE TABLE IF NOT EXISTS workout_template_exercises (
  id                       TEXT    PRIMARY KEY,
  template_id              TEXT    NOT NULL,
  exercise_id              TEXT    NOT NULL,
  exercise_name_snapshot   TEXT    NOT NULL CHECK (length(trim(exercise_name_snapshot)) BETWEEN 2 AND 80),
  muscle_group_snapshot    TEXT    NOT NULL,
  equipment_snapshot       TEXT    NOT NULL,
  load_modality_snapshot   TEXT    NOT NULL CHECK (load_modality_snapshot IN (
                             'EXTERNAL_TOTAL',
                             'EXTERNAL_UNILATERAL',
                             'BODYWEIGHT',
                             'BODYWEIGHT_PLUS_LOAD',
                             'ASSISTED'
                           )),
  default_unit_snapshot    TEXT    NOT NULL CHECK (default_unit_snapshot IN ('kg', 'lb')),
  display_order            INTEGER NOT NULL CHECK (display_order >= 1),
  notes                    TEXT    NULL CHECK (notes IS NULL OR length(notes) <= 500),
  created_at               TEXT    NOT NULL,
  updated_at               TEXT    NOT NULL,
  deleted_at               TEXT    NULL,
  FOREIGN KEY (template_id) REFERENCES workout_templates(id) ON DELETE RESTRICT,
  FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE RESTRICT
);

-- 4. WorkoutTemplateSet — Prescrição INICIAL original de cada série do modelo
CREATE TABLE IF NOT EXISTS workout_template_sets (
  id                   TEXT    PRIMARY KEY,
  template_exercise_id TEXT    NOT NULL,
  set_order            INTEGER NOT NULL CHECK (set_order >= 1),
  initial_load         REAL    NOT NULL CHECK (initial_load >= 0 AND initial_load <= 2000),
  initial_reps         INTEGER NOT NULL CHECK (initial_reps >= 1 AND initial_reps <= 999),
  load_unit            TEXT    NOT NULL CHECK (load_unit IN ('kg', 'lb')),
  created_at           TEXT    NOT NULL,
  updated_at           TEXT    NOT NULL,
  deleted_at           TEXT    NULL,
  FOREIGN KEY (template_exercise_id) REFERENCES workout_template_exercises(id) ON DELETE RESTRICT
);

-- 7. WorkoutSession — Execução em data/horário específicos (fotografia de sessão)
CREATE TABLE IF NOT EXISTS workout_sessions (
  id                      TEXT    PRIMARY KEY,
  session_date            TEXT    NOT NULL CHECK (session_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  started_at              TEXT    NOT NULL,
  local_start_time        TEXT    NOT NULL CHECK (local_start_time GLOB '[0-9][0-9]:[0-9][0-9]:[0-9][0-9]'),
  completed_at            TEXT    NULL,
  timezone_offset_minutes INTEGER NOT NULL,
  status                  TEXT    NOT NULL CHECK (status IN ('IN_PROGRESS', 'COMPLETED', 'INTERRUPTED')),
  creation_type           TEXT    NOT NULL CHECK (creation_type IN ('FREE', 'TEMPLATE_BASED')),
  source_template_id      TEXT    NULL,
  source_template_version INTEGER NULL CHECK (source_template_version IS NULL OR source_template_version >= 1),
  workout_title_snapshot  TEXT    NOT NULL CHECK (length(trim(workout_title_snapshot)) BETWEEN 1 AND 100),
  notes                   TEXT    NULL CHECK (notes IS NULL OR length(notes) <= 500),
  created_at              TEXT    NOT NULL,
  updated_at              TEXT    NOT NULL,
  deleted_at              TEXT    NULL,
  FOREIGN KEY (source_template_id) REFERENCES workout_templates(id) ON DELETE RESTRICT,
  CHECK (
    (creation_type = 'FREE' AND source_template_id IS NULL AND source_template_version IS NULL)
    OR
    (creation_type = 'TEMPLATE_BASED' AND source_template_id IS NOT NULL AND source_template_version IS NOT NULL)
  ),
  CHECK (status != 'COMPLETED' OR completed_at IS NOT NULL)
);

-- 8. SessionExercise — Fotografia histórica do exercício dentro da sessão
CREATE TABLE IF NOT EXISTS session_exercises (
  id                           TEXT    PRIMARY KEY,
  session_id                   TEXT    NOT NULL,
  exercise_id                  TEXT    NOT NULL,
  source_template_exercise_id  TEXT    NULL,
  exercise_name_snapshot       TEXT    NOT NULL CHECK (length(trim(exercise_name_snapshot)) BETWEEN 2 AND 80),
  muscle_group_snapshot        TEXT    NOT NULL,
  equipment_snapshot           TEXT    NOT NULL,
  load_modality_snapshot       TEXT    NOT NULL CHECK (load_modality_snapshot IN (
                                 'EXTERNAL_TOTAL',
                                 'EXTERNAL_UNILATERAL',
                                 'BODYWEIGHT',
                                 'BODYWEIGHT_PLUS_LOAD',
                                 'ASSISTED'
                               )),
  display_order                INTEGER NOT NULL CHECK (display_order >= 1),
  notes                        TEXT    NULL CHECK (notes IS NULL OR length(notes) <= 500),
  created_at                   TEXT    NOT NULL,
  updated_at                   TEXT    NOT NULL,
  deleted_at                   TEXT    NULL,
  FOREIGN KEY (session_id) REFERENCES workout_sessions(id) ON DELETE RESTRICT,
  FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE RESTRICT,
  FOREIGN KEY (source_template_exercise_id) REFERENCES workout_template_exercises(id) ON DELETE RESTRICT
);

-- 9. SessionSet — Planejado e Executado em colunas explicitamente separadas
CREATE TABLE IF NOT EXISTS session_sets (
  id                      TEXT    PRIMARY KEY,
  session_exercise_id     TEXT    NOT NULL,
  set_number              INTEGER NOT NULL CHECK (set_number >= 1),
  planned_load            REAL    NULL CHECK (planned_load IS NULL OR (planned_load >= 0 AND planned_load <= 2000)),
  planned_reps            INTEGER NULL CHECK (planned_reps IS NULL OR (planned_reps >= 1 AND planned_reps <= 999)),
  planned_source          TEXT    NOT NULL DEFAULT 'NONE' CHECK (planned_source IN (
                            'INITIAL_PRESCRIPTION',
                            'LATEST_REFERENCE',
                            'NONE'
                          )),
  executed_load           REAL    NULL CHECK (executed_load IS NULL OR (executed_load >= 0 AND executed_load <= 2000)),
  executed_reps           INTEGER NULL CHECK (executed_reps IS NULL OR (executed_reps >= 1 AND executed_reps <= 999)),
  load_unit               TEXT    NOT NULL CHECK (load_unit IN ('kg', 'lb')),
  source_template_set_id  TEXT    NULL,
  completion_status       TEXT    NOT NULL DEFAULT 'PENDING' CHECK (completion_status IN ('PENDING', 'COMPLETED', 'SKIPPED')),
  completed_at            TEXT    NULL,
  notes                   TEXT    NULL CHECK (notes IS NULL OR length(notes) <= 250),
  created_at              TEXT    NOT NULL,
  updated_at              TEXT    NOT NULL,
  deleted_at              TEXT    NULL,
  FOREIGN KEY (session_exercise_id) REFERENCES session_exercises(id) ON DELETE RESTRICT,
  FOREIGN KEY (source_template_set_id) REFERENCES workout_template_sets(id) ON DELETE RESTRICT,
  CHECK (
    completion_status != 'COMPLETED'
    OR (executed_load IS NOT NULL AND executed_reps IS NOT NULL AND completed_at IS NOT NULL)
  )
);

-- 5. TemplateSetLatestReference — Separada fisicamente de workout_template_sets
CREATE TABLE IF NOT EXISTS template_set_latest_references (
  template_set_id        TEXT    PRIMARY KEY,
  latest_load            REAL    NOT NULL CHECK (latest_load >= 0 AND latest_load <= 2000),
  latest_reps            INTEGER NOT NULL CHECK (latest_reps >= 1 AND latest_reps <= 999),
  load_unit              TEXT    NOT NULL CHECK (load_unit IN ('kg', 'lb')),
  execution_date         TEXT    NOT NULL CHECK (execution_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  executed_at            TEXT    NOT NULL,
  source_session_id      TEXT    NOT NULL,
  source_session_set_id  TEXT    NOT NULL,
  updated_at             TEXT    NOT NULL,
  FOREIGN KEY (template_set_id) REFERENCES workout_template_sets(id) ON DELETE RESTRICT,
  FOREIGN KEY (source_session_id) REFERENCES workout_sessions(id) ON DELETE RESTRICT,
  FOREIGN KEY (source_session_set_id) REFERENCES session_sets(id) ON DELETE RESTRICT
);

-- 6. WeeklySchedule — Programação semanal recorrente (treinos e descansos)
CREATE TABLE IF NOT EXISTS weekly_schedules (
  id             TEXT    PRIMARY KEY,
  day_of_week    INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Domingo .. 6=Sábado
  entry_type     TEXT    NOT NULL CHECK (entry_type IN ('WORKOUT', 'REST')),
  template_id    TEXT    NULL,
  display_order  INTEGER NOT NULL DEFAULT 1 CHECK (display_order >= 1),
  is_active      INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  notes          TEXT    NULL CHECK (notes IS NULL OR length(notes) <= 250),
  created_at     TEXT    NOT NULL,
  updated_at     TEXT    NOT NULL,
  deleted_at     TEXT    NULL,
  FOREIGN KEY (template_id) REFERENCES workout_templates(id) ON DELETE RESTRICT,
  CHECK (
    (entry_type = 'WORKOUT' AND template_id IS NOT NULL)
    OR
    (entry_type = 'REST' AND template_id IS NULL)
  )
);

-- 10. CalendarDayOverride — Exceções e agendamentos em datas civis específicas
CREATE TABLE IF NOT EXISTS calendar_day_overrides (
  id             TEXT    PRIMARY KEY,
  calendar_date  TEXT    NOT NULL CHECK (calendar_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  override_type  TEXT    NOT NULL CHECK (override_type IN ('SCHEDULED_WORKOUT', 'REST_DAY')),
  template_id    TEXT    NULL,
  display_order  INTEGER NOT NULL DEFAULT 1 CHECK (display_order >= 1),
  notes          TEXT    NULL CHECK (notes IS NULL OR length(notes) <= 250),
  created_at     TEXT    NOT NULL,
  updated_at     TEXT    NOT NULL,
  deleted_at     TEXT    NULL,
  FOREIGN KEY (template_id) REFERENCES workout_templates(id) ON DELETE RESTRICT,
  CHECK (
    (override_type = 'SCHEDULED_WORKOUT' AND template_id IS NOT NULL)
    OR
    (override_type = 'REST_DAY' AND template_id IS NULL)
  )
);

-- 11. BackupAuditLog — Trilha local de exportações e importações
CREATE TABLE IF NOT EXISTS backup_audit_logs (
  id                   TEXT PRIMARY KEY,
  operation_type       TEXT NOT NULL CHECK (operation_type IN ('EXPORT_JSON', 'EXPORT_CSV', 'IMPORT_MERGE', 'IMPORT_REPLACE')),
  backup_version       TEXT NULL,
  schema_version       INTEGER NOT NULL,
  integrity_hash       TEXT NULL,
  records_summary_json TEXT NOT NULL,
  status               TEXT NOT NULL CHECK (status IN ('SUCCESS', 'REJECTED', 'ROLLED_BACK')),
  error_code           TEXT NULL,
  created_at           TEXT NOT NULL
);
```

> **Nota sobre FK circular `workout_templates.created_from_session_id`:** para evitar dependência circular de criação entre `workout_templates` e `workout_sessions` no SQLite, a coluna `created_from_session_id` é validada no `Application Service` + `CHECK`/`FOREIGN KEY` lógica na migração ou via `PRAGMA defer_foreign_keys = ON` quando necessário em restauração de backup. Caso uma migração futura decida declarar a FK física após a criação de ambas, ela deverá recriar a tabela de forma segura.

---

## 3. Índices de Unicidade e Performance

```sql
-- Exercícios: unicidade de nome normalizado apenas entre ATIVOS não deletados
CREATE UNIQUE INDEX IF NOT EXISTS uq_exercises_active_normalized_name
  ON exercises (normalized_name)
  WHERE status = 'ACTIVE' AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_exercises_search
  ON exercises (status, muscle_group, equipment, normalized_name)
  WHERE deleted_at IS NULL;

-- Modelos: listagem por estado e busca
CREATE INDEX IF NOT EXISTS idx_workout_templates_status_updated
  ON workout_templates (status, updated_at DESC)
  WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_template_exercises_order
  ON workout_template_exercises (template_id, display_order)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_template_exercises_exercise
  ON workout_template_exercises (exercise_id)
  WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_template_sets_order
  ON workout_template_sets (template_exercise_id, set_order)
  WHERE deleted_at IS NULL;

-- Sessões: no máximo 1 sessão IN_PROGRESS ativa simultaneamente (RN-M04-03)
CREATE UNIQUE INDEX IF NOT EXISTS uq_workout_sessions_single_in_progress
  ON workout_sessions (status)
  WHERE status = 'IN_PROGRESS' AND deleted_at IS NULL;

-- Calendário e histórico por data civil local
CREATE INDEX IF NOT EXISTS idx_workout_sessions_date_status
  ON workout_sessions (session_date DESC, status, completed_at DESC)
  WHERE deleted_at IS NULL;

-- Recálculo cronológico de referências por modelo
CREATE INDEX IF NOT EXISTS idx_workout_sessions_template_chronological
  ON workout_sessions (source_template_id, session_date DESC, completed_at DESC, started_at DESC)
  WHERE status = 'COMPLETED' AND source_template_id IS NOT NULL AND deleted_at IS NULL;

-- Exercícios e séries da sessão
CREATE UNIQUE INDEX IF NOT EXISTS uq_session_exercises_order
  ON session_exercises (session_id, display_order)
  WHERE deleted_at IS NULL;

-- Análise de evolução por exercício (MOD-08)
CREATE INDEX IF NOT EXISTS idx_session_exercises_analytics
  ON session_exercises (exercise_id, session_id)
  WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_session_sets_order
  ON session_sets (session_exercise_id, set_number)
  WHERE deleted_at IS NULL;

-- Algoritmo determinístico de atualização/recálculo de TemplateSetLatestReference
CREATE INDEX IF NOT EXISTS idx_session_sets_source_template_set
  ON session_sets (source_template_set_id, completion_status, updated_at DESC, id DESC)
  WHERE source_template_set_id IS NOT NULL AND deleted_at IS NULL;

-- Referências: rastreio por sessão de origem
CREATE INDEX IF NOT EXISTS idx_latest_ref_source_session
  ON template_set_latest_references (source_session_id);

-- Calendário: grade semanal e exceções por data
CREATE INDEX IF NOT EXISTS idx_weekly_schedules_day_active
  ON weekly_schedules (day_of_week, is_active, display_order)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_calendar_day_overrides_date
  ON calendar_day_overrides (calendar_date, override_type, display_order)
  WHERE deleted_at IS NULL;

-- Evita dois registros REST_DAY ativos para a mesma data civil
CREATE UNIQUE INDEX IF NOT EXISTS uq_calendar_day_overrides_single_rest
  ON calendar_day_overrides (calendar_date)
  WHERE override_type = 'REST_DAY' AND deleted_at IS NULL;
```

---

## 4. Integridade Referencial e Estratégia de Exclusões Lógicas

### 4.1 Por que `ON DELETE RESTRICT` em todas as FKs?

- Impede que qualquer remoção acidental apague em cascata sessões antigas, snapshots ou referências.
- Qualquer tentativa de apagar fisicamente um `Exercise`, `WorkoutTemplate` ou `WorkoutTemplateSet` referenciado é bloqueada pelo próprio SQLite.

### 4.2 Diferença entre Arquivamento (`status = 'ARCHIVED'`) e Exclusão Lógica (`deleted_at`)

| Conceito                                                           | Quando Usar                                                                                                                                                              | Efeito nas Consultas                                                             | Efeito no Histórico                                                                                                                                       |
| :----------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Arquivamento** (`status = 'ARCHIVED'`, `archived_at` preenchido) | Usuário arquiva exercício ou modelo para não usar mais no dia a dia.                                                                                                     | Oculto dos seletores padrão; visível no filtro `Arquivados`; pode ser reativado. | Sessões passadas e referências permanecem 100% intactas.                                                                                                  |
| **Exclusão Lógica** (`deleted_at` ISO-8601 UTC preenchido)         | Remoção estrutural confirmada de item de modelo (`WorkoutTemplateExercise`/`Set`), descarte de `DRAFT`, remoção de agendamento ou exclusão lógica excepcional de sessão. | Ignorado por todas as queries de negócio (`WHERE deleted_at IS NULL`).           | FKs históricas continuam válidas; no caso de exclusão lógica de sessão `COMPLETED`, dispara recálculo determinístico de `template_set_latest_references`. |

> **Regra para índices de ordem:** ao reordenar itens dentro de uma mesma transação SQLite com índices `UNIQUE` em `(parent_id, order)`, a atualização deve usar o padrão **shift temporário** (ex.: mover ordens para valores negativos ou `+1000000` antes de gravar `1..N`, ou desativar temporariamente apenas o índice se necessário — preferindo sempre shift positivo para evitar violações temporárias em SQLite).

---

## 5. Estratégia de Migrações Versionadas

1. **Fonte única de verdade:** tabela `schema_migrations` combinada com `PRAGMA user_version` (sempre igual à maior versão aplicada com sucesso).
2. **Pipeline de execução na abertura do app:**
   1. Abre conexão e aplica os 5 `PRAGMAs` obrigatórios.
   2. Garante existência de `schema_migrations`.
   3. Compara `SELECT MAX(version) FROM schema_migrations` com o catálogo ordenado (`0001`, `0002`, ...).
   4. Valida `checksum_sha256` de cada migração já aplicada (detecta alteração indevida em migração antiga).
   5. Para cada migração pendente, executa dentro de **`BEGIN IMMEDIATE ... COMMIT`**:
      - Aplica o DDL/DML da migração;
      - Executa `PRAGMA foreign_key_check;`; se houver qualquer linha retornada, força `ROLLBACK` imediato;
      - Insere o registro em `schema_migrations` e atualiza `PRAGMA user_version = <version>`;
      - Confirma `COMMIT`.
3. **Regra de ouro:** migrações já publicadas são **imutáveis**; evoluções de schema exigem nova migração `NNNN+1`. Nunca usar `DROP TABLE` destrutivo sobre dados do usuário.

---

## 6. Recuperação de Falhas e Durabilidade

1. **Falha durante escrita transacional (bateria, crash, disco cheio):** o SQLite com `WAL` + `BEGIN IMMEDIATE` garante atomicidade; na reabertura, transações não confirmadas são revertidas automaticamente pelo log WAL.
2. **Sessão interrompida por fechamento abrupto:** sessões `IN_PROGRESS` são salvas incrementalmente (auto-save) e permanecem íntegras; na reabertura o usuário escolhe retomar, concluir ou descartar (`INTERRUPTED`).
3. **Safety Snapshot antes de restauração `REPLACE_ALL`:** antes de executar substituição total via Backup (`TX-10`), o módulo `Database` cria uma cópia local temporária do arquivo `.db` (checkpoint WAL via `PRAGMA wal_checkpoint(TRUNCATE)`). Se a restauração ou o `PRAGMA foreign_key_check` falhar, restaura o snapshot original.
4. **Reconstrução determinística de referências:** como `template_set_latest_references` é uma projeção derivada das sessões `COMPLETED` + `session_sets`, o app sempre pode executar `RebuildAllLatestReferences()` (via `TX-06`) após restaurações, migrações ou diagnósticos de integridade sem perder nenhum dado histórico.
5. **Verificação periódica:** antes de exportações de backup JSON, executar `PRAGMA quick_check;` e `PRAGMA foreign_key_check;` para impedir exportar bancos corrompidos.

---

## 7. Migração `0002_exercise_progression_settings` (Missão 010)

Adiciona a **13ª tabela** para persistir configurações individuais de progressão e descarte de sugestões do módulo de Análise de Desempenho (`MOD-08`), sem alterar a migração imutável `0001`:

```sql
CREATE TABLE IF NOT EXISTS exercise_progression_settings (
  exercise_id TEXT PRIMARY KEY REFERENCES exercises(id) ON DELETE RESTRICT,
  target_reps_min INTEGER NOT NULL DEFAULT 8 CHECK (target_reps_min BETWEEN 1 AND 999),
  target_reps_max INTEGER NOT NULL DEFAULT 12 CHECK (target_reps_max BETWEEN target_reps_min AND 999),
  weight_increment REAL NOT NULL DEFAULT 2.5 CHECK (weight_increment > 0 AND weight_increment <= 100),
  load_unit TEXT NOT NULL DEFAULT 'kg' CHECK (load_unit IN ('kg', 'lb')),
  dismissed_suggestion_signature TEXT NULL,
  dismissed_at TEXT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
```

- **Backup JSON (`CURRENT_SCHEMA_VERSION = 2`):** inclui a coleção `exerciseProgressionSettings` (com validação de integridade/FK e remapeamento de `exerciseId` em `MERGE`). Backups `schemaVersion = 1` continuam aceitos de forma retrocompatível (coleção tratada como vazia).
