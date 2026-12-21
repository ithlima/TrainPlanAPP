# DIAGRAMS — Diagramas Arquiteturais, DER e Fluxos

> **Projeto:** AcadMarjor
> **Missão:** Missão 003 (Arquitetura Modular e Modelo de Dados Completo)
> **Status:** Especificação visual (nenhuma tela ou código implementado ainda)

---

## 1. Arquitetura Modular e Fluxo de Dependências

```mermaid
flowchart TB
  App["app/ (Rotas finas Expo Router)"]
  Pres["Presentation (Telas, Hooks, ViewModels)"]
  SharedUI["Shared Components (UI Acessivel e Primitivos SVG)"]
  AppSvc["Application Services (Casos de Uso e UnitOfWork)"]
  Domain["Domain (Entidades, Regras Puras e Contratos)"]
  Repo["Repositories (Implementacoes e Queries SQL Parametrizadas)"]
  DB["Database (expo-sqlite, PRAGMAs, Migrations, Recovery)"]
  Utils["Utilities (Datas Civis, Decimais Exatos, UUID, Hash, CSV)"]
  Boot["Bootstrap (Composition Root / Injecao de Dependencias)"]

  App --> Pres
  Pres --> AppSvc
  Pres --> SharedUI
  Pres --> Domain
  Pres --> Utils
  SharedUI --> Utils
  AppSvc --> Domain
  AppSvc --> Utils
  Repo --> Domain
  Repo --> DB
  Repo --> Utils
  Domain --> Utils
  DB --> Utils

  Boot -.-> Pres
  Boot -.-> AppSvc
  Boot -.-> Repo
  Boot -.-> DB
```

---

## 2. Diagrama Entidade-Relacionamento (DER) — 12 Tabelas SQLite

> **Entidades nucleares:** `Exercise`, `WorkoutTemplate`, `WorkoutTemplateExercise`, `WorkoutTemplateSet`, `TemplateSetLatestReference`, `WeeklySchedule`, `WorkoutSession`, `SessionExercise` e `SessionSet` (mais `CalendarDayOverride`, `SchemaMigration` e `BackupAuditLog`).

```mermaid
erDiagram
  EXERCISES ||--o{ WORKOUT_TEMPLATE_EXERCISES : "referenciado_em"
  EXERCISES ||--o{ SESSION_EXERCISES : "identifica_original"

  WORKOUT_TEMPLATES ||--o{ WORKOUT_TEMPLATE_EXERCISES : "contem"
  WORKOUT_TEMPLATE_EXERCISES ||--o{ WORKOUT_TEMPLATE_SETS : "define_series_iniciais"
  WORKOUT_TEMPLATE_SETS ||--o| TEMPLATE_SET_LATEST_REFERENCES : "possui_ultima_ref"

  WORKOUT_TEMPLATES ||--o{ WEEKLY_SCHEDULES : "programado_em"
  WORKOUT_TEMPLATES ||--o{ CALENDAR_DAY_OVERRIDES : "agendado_em"
  WORKOUT_TEMPLATES o|--o{ WORKOUT_SESSIONS : "origina_opcional"

  WORKOUT_SESSIONS ||--o{ SESSION_EXERCISES : "fotografa_exercicios"
  SESSION_EXERCISES ||--o{ SESSION_SETS : "registra_series"

  WORKOUT_TEMPLATE_EXERCISES o|--o{ SESSION_EXERCISES : "origem_opcional"
  WORKOUT_TEMPLATE_SETS o|--o{ SESSION_SETS : "serie_origem_opcional"

  WORKOUT_SESSIONS ||--o{ TEMPLATE_SET_LATEST_REFERENCES : "sessao_vencedora"
  SESSION_SETS ||--o{ TEMPLATE_SET_LATEST_REFERENCES : "serie_vencedora"

  EXERCISES {
    TEXT id PK
    TEXT name
    TEXT normalized_name UK
    TEXT muscle_group
    TEXT equipment
    TEXT load_modality
    TEXT default_load_unit
    TEXT status
    TEXT deleted_at
  }

  WORKOUT_TEMPLATES {
    TEXT id PK
    TEXT title
    INTEGER structural_version
    TEXT status
    TEXT created_from_session_id
    TEXT archived_at
    TEXT deleted_at
  }

  WORKOUT_TEMPLATE_EXERCISES {
    TEXT id PK
    TEXT template_id FK
    TEXT exercise_id FK
    TEXT exercise_name_snapshot
    INTEGER display_order
    TEXT deleted_at
  }

  WORKOUT_TEMPLATE_SETS {
    TEXT id PK
    TEXT template_exercise_id FK
    INTEGER set_order
    REAL initial_load
    INTEGER initial_reps
    TEXT load_unit
    TEXT deleted_at
  }

  TEMPLATE_SET_LATEST_REFERENCES {
    TEXT template_set_id PK
    REAL latest_load
    INTEGER latest_reps
    TEXT load_unit
    TEXT execution_date
    TEXT executed_at
    TEXT source_session_id FK
    TEXT source_session_set_id FK
  }

  WEEKLY_SCHEDULES {
    TEXT id PK
    INTEGER day_of_week
    TEXT entry_type
    TEXT template_id FK
    INTEGER display_order
    INTEGER is_active
    TEXT deleted_at
  }

  CALENDAR_DAY_OVERRIDES {
    TEXT id PK
    TEXT calendar_date
    TEXT override_type
    TEXT template_id FK
    INTEGER display_order
    TEXT deleted_at
  }

  WORKOUT_SESSIONS {
    TEXT id PK
    TEXT session_date
    TEXT local_start_time
    TEXT started_at
    TEXT completed_at
    TEXT status
    TEXT creation_type
    TEXT source_template_id FK
    INTEGER source_template_version
    TEXT workout_title_snapshot
    TEXT deleted_at
  }

  SESSION_EXERCISES {
    TEXT id PK
    TEXT session_id FK
    TEXT exercise_id FK
    TEXT source_template_exercise_id FK
    TEXT exercise_name_snapshot
    INTEGER display_order
    TEXT deleted_at
  }

  SESSION_SETS {
    TEXT id PK
    TEXT session_exercise_id FK
    INTEGER set_number
    REAL planned_load
    INTEGER planned_reps
    TEXT planned_source
    REAL executed_load
    INTEGER executed_reps
    TEXT load_unit
    TEXT source_template_set_id FK
    TEXT completion_status
    TEXT deleted_at
  }

  SCHEMA_MIGRATIONS {
    INTEGER version PK
    TEXT name UK
    TEXT checksum_sha256
    TEXT applied_at
  }

  BACKUP_AUDIT_LOGS {
    TEXT id PK
    TEXT operation_type
    INTEGER schema_version
    TEXT integrity_hash
    TEXT status
    TEXT created_at
  }
```

---

## 3. Separação: Prescrição Inicial vs. Última Referência vs. Fotografia da Sessão

```mermaid
flowchart LR
  subgraph Modelo["Definicao do Modelo (Isolada)"]
    WTS["WorkoutTemplateSet\n(initial_load, initial_reps)"]
    REF["TemplateSetLatestReference\n(latest_load, latest_reps, execution_date)"]
  end

  subgraph Sessao["Snapshot da Sessao (Imutavel apos Check-in)"]
    SS["SessionSet\nplanned_load / planned_reps / planned_source\nexecuted_load / executed_reps / completion_status"]
  end

  WTS -->|"Sem referencia previa\n(INITIAL_PRESCRIPTION)"| SS
  REF -->|"Se existir referencia\n(LATEST_REFERENCE)"| SS
  SS -->|"Check-in COMPLETED mais recente\n(TX-06 nunca altera WTS)"| REF
```

---

## 4. Fluxo Transacional: Abertura por Modelo, Execução e Check-in Atômico

```mermaid
sequenceDiagram
  actor U as Usuario
  participant P as Presentation
  participant S as SessionService
  participant UoW as SqliteUnitOfWork
  participant R as Repositories
  participant DB as SQLite

  U->>P: Toca em "Adicionar treino" e escolhe Modelo
  P->>S: startFromTemplate(templateId, localDate)
  S->>UoW: runInTransaction()
  UoW->>DB: BEGIN IMMEDIATE
  S->>R: Ler Modelo + TemplateSets + LatestReferences
  S->>R: Criar WorkoutSession (snapshot + version)
  S->>R: Criar SessionExercises (nomes fotografados)
  S->>R: Criar SessionSets (planned=Ref??Initial, status=PENDING)
  UoW->>DB: COMMIT
  P-->>U: Exibe sessao pronta para execucao

  U->>P: Altera carga/reps e adiciona serie extra
  P->>S: addExtraSet / updateSet (source_template_set_id=NULL)
  S->>R: Auto-save em session_sets (modelo intacto)

  U->>P: Toca em "Concluir / Check-in"
  P->>S: completeSession(sessionId, pendingDecision)
  S->>UoW: runInTransaction()
  UoW->>DB: BEGIN IMMEDIATE
  S->>R: Atualizar status='COMPLETED', completed_at=now
  S->>R: Reconciliar TemplateSetLatestReference (TX-06)
  alt Sucesso
    UoW->>DB: COMMIT
    P-->>U: Check-in confirmado
  else Qualquer erro SQLite
    UoW->>DB: ROLLBACK
    P-->>U: ERR-INT-001 (dados preservados IN_PROGRESS)
  end
```

---

## 5. Algoritmo Determinístico de Reconciliação de `TemplateSetLatestReference` (`TX-06`)

```mermaid
flowchart TD
  Start["Inicio: evento de Check-in, Retificacao\nExclusao Logica ou Importacao"]
  Collect["Coletar uniao dos source_template_set_id afetados\n(antes U depois)"]
  Loop{"Proximo template_set_id?"}
  CheckTpl{"WorkoutTemplateSet existe\ne deleted_at IS NULL?"}
  Query["Consultar todas as session_sets COMPLETED\nem workout_sessions COMPLETED nao deletadas\n(ignora IN_PROGRESS e INTERRUPTED)"]
  Order["ORDER BY session_date DESC,\ncompleted_at DESC, started_at DESC,\nupdated_at DESC, id DESC LIMIT 1"]
  HasWinner{"Encontrou vencedor?"}
  Upsert["UPSERT em template_set_latest_references\n(nunca altera initial_load / initial_reps)"]
  DelRef["DELETE FROM template_set_latest_references\n(volta para prescricao inicial)"]
  Done["Fim da reconciliacao dentro da transacao"]

  Start --> Collect --> Loop
  Loop -->|"Sim"| CheckTpl
  CheckTpl -->|"Nao"| DelRef --> Loop
  CheckTpl -->|"Sim"| Query --> Order --> HasWinner
  HasWinner -->|"Sim"| Upsert --> Loop
  HasWinner -->|"Nao"| DelRef
  Loop -->|"Nao"| Done
```

---

## 6. Fluxo: Salvar Treino Livre como Novo Modelo (`TX-08`)

```mermaid
sequenceDiagram
  actor U as Usuario
  participant P as Presentation
  participant S as PromoteSessionService
  participant UoW as SqliteUnitOfWork
  participant R as Repositories

  U->>P: Toca em "Salvar como modelo" em sessao FREE
  P->>S: promoteFreeSessionToTemplate(sessionId, title)
  S->>UoW: runInTransaction()
  S->>R: Ler WorkoutSession (FREE) + SessionExercises + SessionSets COMPLETED
  S->>R: Criar NOVO WorkoutTemplate (version=1, created_from_session_id)
  S->>R: Copiar SessionExercises -> novos WorkoutTemplateExercises
  S->>R: Copiar executed_load/reps -> initial_load/reps em WorkoutTemplateSets
  Note over R: Sessao FREE original permanece 100% intacta (source_template_id=NULL)
  UoW-->>P: COMMIT com novo templateId
  P-->>U: Novo modelo disponivel na biblioteca
```

---

## 7. Máquinas de Estados (`WorkoutTemplate` e `WorkoutSession`)

```mermaid
stateDiagram-v2
  [*] --> DRAFT : Criar rascunho
  [*] --> ACTIVE : Criar e validar (TX-01)
  DRAFT --> ACTIVE : Validar e publicar
  DRAFT --> SOFT_DELETED : Descartar rascunho
  ACTIVE --> ACTIVE : Editar prescricao ou estrutura confirmada (v+1)
  ACTIVE --> ARCHIVED : Arquivar (desativa agendamentos futuros)
  ARCHIVED --> ACTIVE : Desarquivar
```

```mermaid
stateDiagram-v2
  [*] --> IN_PROGRESS : Iniciar FREE ou TEMPLATE_BASED (TX-03)
  IN_PROGRESS --> IN_PROGRESS : Auto-save / Serie extra (TX-04)
  IN_PROGRESS --> INTERRUPTED : Descartar ou interromper (nao afeta referencias)
  IN_PROGRESS --> COMPLETED : Check-in atomico (TX-05 + TX-06)
  COMPLETED --> COMPLETED : Retificacao auditada (recalcula TX-06)
  COMPLETED --> SOFT_DELETED : Exclusao logica excepcional (recalcula TX-06)
```

---

## 8. Pipeline de Migração, Importação de Backup e Recuperação de Falhas

```mermaid
sequenceDiagram
  participant App as Bootstrap / BackupService
  participant Mem as Validador em Memoria
  participant DB as Database (expo-sqlite)

  App->>DB: Abre conexao + WAL + foreign_keys=ON + busy_timeout
  App->>DB: Executa MigrationRunner (checksum + user_version + foreign_key_check)

  Note over App,DB: Importacao de Backup JSON (TX-10)
  App->>Mem: Valida sintaxe, app, schemaVersion, hash, FKs internas
  alt Arquivo invalido
    Mem-->>App: Rejeita (ERR-BKP-001..004) sem tocar no SQLite
  else Arquivo valido
    App->>DB: Se REPLACE_ALL -> wal_checkpoint + cria safety snapshot .db
    App->>DB: BEGIN IMMEDIATE
    App->>DB: Aplica MERGE_SKIP_EXISTING ou REPLACE_ALL
    App->>DB: RebuildAllLatestReferences() (TX-06)
    App->>DB: PRAGMA foreign_key_check
    alt Integridade OK
      App->>DB: Grava backup_audit_logs (SUCCESS) + COMMIT
    else Falha / Inconsistencia
      App->>DB: ROLLBACK (e restaura safety snapshot se necessario)
    end
  end
```
