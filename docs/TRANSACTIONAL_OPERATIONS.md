# TRANSACTIONAL_OPERATIONS — Operações Transacionais e Algoritmos Determinísticos

> **Projeto:** AcadMarjor
> **Missão:** Missão 003 (Arquitetura Modular e Modelo de Dados Completo)
> **Status:** Especificação formal (nenhum código implementado ainda)
> **Documentos relacionados:** [ARCHITECTURE.md](./ARCHITECTURE.md) · [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) · [DATA_DICTIONARY.md](./DATA_DICTIONARY.md) · [DIAGRAMS.md](./DIAGRAMS.md)

---

## 1. Protocolo Transacional Padrão (`SqliteUnitOfWork`)

1. Toda operação de escrita composta executa dentro de **`BEGIN IMMEDIATE TRANSACTION`**, garantindo aquisição imediata do lock de escrita sem deadlock.
2. Os `Application Services` abrem a transação via abstração `UnitOfWork.runInTransaction(async (tx) => ...)` — sem nunca importar `expo-sqlite`.
3. Os `Repositories` recebem o `SqlExecutor` vinculado à transação ativa (`tx`).
4. Em qualquer exceção ou violação de regra/constraint:
   - Executa **`ROLLBACK`** completo;
   - Propaga `Result.err(DomainError)` (`ERR-INT-001` em falhas de banco);
   - Nenhum estado parcial permanece gravado.
5. Operações com risco estrutural (migrações e importação de backup) executam `PRAGMA foreign_key_check;` **antes** do `COMMIT`.

---

## 2. Catálogo das 10 Operações Transacionais

### `TX-01` — Criar e Salvar `WorkoutTemplate` (`DRAFT` ou `ACTIVE`)

- **Pré-condições:** Se `ACTIVE`, título `>= 2` chars, `>= 1` exercício e `>= 1` série por exercício com `initial_reps >= 1` e `initial_load >= 0`.
- **Passos na transação:**
  1. Inserir linha em `workout_templates` (`structural_version = 1`, `status = 'DRAFT' | 'ACTIVE'`).
  2. Para cada exercício (`1..N`): ler registro atual em `exercises`, fotografar `name`, `muscle_group`, `equipment`, `load_modality`, `default_load_unit` e inserir em `workout_template_exercises` com **novo UUID estável**.
  3. Para cada série (`1..M`): inserir em `workout_template_sets` com **novo UUID estável**, `initial_load`, `initial_reps` e `load_unit`.
  4. `COMMIT`.
- **Rollback:** qualquer falha de validação, FK ou disco reverte tudo mantendo os dados no formulário da UI.

### `TX-02` — Editar `WorkoutTemplate` (Não-Estrutural vs. Estrutural Confirmada)

- **Separação obrigatória:**
  - **Edição não-estrutural** (título, notas, ajuste de `initial_load` / `initial_reps` / `load_unit` em séries existentes): **não** altera `structural_version`, **não** toca em `template_set_latest_references` e **não** altera nenhuma sessão passada.
  - **Edição estrutural** (adicionar/remover/reordenar exercícios ou séries): **exige confirmação explícita** do usuário (`confirmStructuralChange = true`). Sem confirmação, operação é recusada pelo `Application Service`.
- **Passos na transação (quando confirmada):**
  1. Verificar que `confirmStructuralChange === true` se houver diferença na lista/ordem/quantidade de exercícios ou séries.
  2. Incrementar `workout_templates.structural_version = structural_version + 1` e atualizar `updated_at`.
  3. Manter **inalterados os IDs estáveis** de `WorkoutTemplateExercise` e `WorkoutTemplateSet` que permaneceram no modelo (preservando vínculo histórico com `TemplateSetLatestReference`).
  4. Aplicar **shift temporário de ordem** (`+1000000`) nos itens ativos afetados antes de renumerar `1..N` / `1..M` para respeitar índices `UNIQUE`.
  5. Inserir novos exercícios/séries com novos UUIDs estáveis (sem referência prévia).
  6. Para exercícios/séries removidos: aplicar exclusão lógica (`deleted_at = nowUtc`) e **remover apenas suas linhas em `template_set_latest_references`** (nunca apagar `session_sets` ou `workout_sessions` antigos!).
  7. `COMMIT`.

### `TX-03` — Instanciar `WorkoutSession` (`FREE` ou `TEMPLATE_BASED`)

- **Pré-condições:** Não existir sessão com `status = 'IN_PROGRESS' AND deleted_at IS NULL` (também garantido fisicamente por `uq_workout_sessions_single_in_progress`). Caso exista, retornar `ERR-DOM-003`.
- **Caso A — Sessão Livre (`creation_type = 'FREE'`):**
  1. Inserir em `workout_sessions` com `source_template_id = NULL`, `source_template_version = NULL`, `status = 'IN_PROGRESS'`, `session_date` local, `local_start_time`, `started_at` UTC e `timezone_offset_minutes`.
  2. `COMMIT`.
- **Caso B — Sessão Baseada em Modelo (`creation_type = 'TEMPLATE_BASED'`):**
  1. Ler `workout_templates` (`status = 'ACTIVE' AND deleted_at IS NULL`), `workout_template_exercises`, `workout_template_sets` e `LEFT JOIN template_set_latest_references`.
  2. Inserir `workout_sessions` fotografando `source_template_id`, `source_template_version = template.structural_version` e `workout_title_snapshot = template.title`.
  3. Para cada `WorkoutTemplateExercise` ativo: inserir `session_exercises` fotografando `exercise_name_snapshot`, `muscle_group_snapshot`, `equipment_snapshot`, `load_modality_snapshot`, `source_template_exercise_id` e `display_order`.
  4. Para cada `WorkoutTemplateSet` ativo: resolver **determinísticamente** o pré-preenchimento:
     - Se existir `template_set_latest_references`: `planned_load = ref.latest_load`, `planned_reps = ref.latest_reps`, `load_unit = ref.load_unit`, `planned_source = 'LATEST_REFERENCE'`.
     - Senão: `planned_load = set.initial_load`, `planned_reps = set.initial_reps`, `load_unit = set.load_unit`, `planned_source = 'INITIAL_PRESCRIPTION'`.
     - Gravar `executed_load = NULL`, `executed_reps = NULL`, `completion_status = 'PENDING'`, `source_template_set_id = set.id`.
  5. `COMMIT`.

### `TX-04` — Auto-Save de Execução, Série Extra Isolada e Interrupção

- **Pré-condições:** Sessão alvo deve estar `IN_PROGRESS` (`ERR-INT-002` se `COMPLETED`).
- **Série extra adicionada na execução:** inserida em `session_sets` com `source_template_set_id = NULL`, `planned_source = 'NONE'`, próximo `set_number`. **Jamais** cria `WorkoutTemplateSet` nem altera `structural_version` do modelo.
- **Exercício extra adicionado na execução:** inserido em `session_exercises` com `source_template_exercise_id = NULL` e fotografia atual do catálogo.
- **Remoção/reordenação de séries durante execução:** ocorre apenas em `session_sets` (`deleted_at` + renumeração `1..M` com shift temporário); modelo intacto.
- **Interrupção/descarte:** atualiza `workout_sessions.status = 'INTERRUPTED'` e `updated_at`. **Nunca** aciona `TX-06` e nunca substitui referências de sessões concluídas.

### `TX-05` — Check-in Atômico (`CompleteWorkoutSession`)

- **Pré-condições:**
  - Sessão existe e está `IN_PROGRESS` (se já `COMPLETED`, retornar resultado idempotente sem duplicar — `ERR-DOM-007`).
  - Se houver séries `PENDING`, exigir decisão explícita do usuário (`MARK_ALL_COMPLETED` ou `SKIP_PENDING` — `ERR-DOM-005`).
  - Pelo menos 1 série com `completion_status = 'COMPLETED'`, `executed_load >= 0` e `executed_reps >= 1` (`ERR-DOM-004`).
- **Passos na transação (`BEGIN IMMEDIATE`):**
  1. Se decisão for `MARK_ALL_COMPLETED`, atualizar séries `PENDING` válidas copiando `planned_*` quando `executed_*` ainda for nulo e definindo `completion_status = 'COMPLETED'`. Se `SKIP_PENDING`, marcar `PENDING` como `'SKIPPED'`.
  2. Atualizar `workout_sessions`: `status = 'COMPLETED'`, `completed_at = nowUtc`, `updated_at = nowUtc`.
  3. Coletar `affectedTemplateSetIds` = todos os `source_template_set_id` distintos não nulos das séries ativas dessa sessão (quando `creation_type = 'TEMPLATE_BASED'`).
  4. Executar **`TX-06` (`reconcileLatestReferences(tx, affectedTemplateSetIds)`)** dentro da **mesma** transação.
  5. `COMMIT`.
- **Rollback:** se qualquer etapa falhar (inclusive o passo 4), `ROLLBACK` reverte o Check-in inteiro; sessão permanece `IN_PROGRESS` e referências anteriores permanecem intactas.

### `TX-06` — Algoritmo Determinístico de Atualização e Recálculo de `TemplateSetLatestReference`

Este algoritmo único é utilizado em **todos** os cenários:

- Novo Check-in (`TX-05`);
- Check-in retroativo (`session_date` anterior ao último registro);
- Edição/retificação ou exclusão lógica de sessão antiga (`TX-07`);
- Reconstrução global após importação de backup (`TX-10`).

#### Query SQL Canônica de Seleção do Vencedor Cronológico

```sql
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
WHERE ss.source_template_set_id = :templateSetId
  AND ss.completion_status = 'COMPLETED'
  AND ss.deleted_at IS NULL
  AND se.deleted_at IS NULL
  AND ws.status = 'COMPLETED'
  AND ws.deleted_at IS NULL
  AND ss.executed_load IS NOT NULL
  AND ss.executed_reps IS NOT NULL
ORDER BY
  ws.session_date DESC,     -- 1º critério: data civil mais recente
  ws.completed_at DESC,     -- 2º critério: check-in mais recente no mesmo dia
  ws.started_at DESC,       -- 3º critério: início mais recente
  ss.updated_at DESC,       -- 4º critério: última alteração da série vencedora
  ss.id DESC                -- 5º critério: desempate determinístico absoluto
LIMIT 1;
```

#### Pseudocódigo Formal (`reconcileLatestReferences`)

```text
PROCEDIMENTO reconcileLatestReferences(tx, affectedTemplateSetIds):
  PARA CADA templateSetId EM unique(affectedTemplateSetIds):
    1. templateSet <- buscar workout_template_sets por id = templateSetId
    2. SE templateSet não existir OU templateSet.deleted_at != NULL:
         DELETE FROM template_set_latest_references WHERE template_set_id = templateSetId
         CONTINUAR
    3. winner <- executar Query SQL Canônica acima para templateSetId
    4. SE winner existir:
         UPSERT INTO template_set_latest_references (
           template_set_id, latest_load, latest_reps, load_unit,
           execution_date, executed_at, source_session_id,
           source_session_set_id, updated_at
         ) VALUES (
           templateSetId, winner.latest_load, winner.latest_reps, winner.load_unit,
           winner.execution_date, winner.executed_at, winner.source_session_id,
           winner.source_session_set_id, nowUtc
         )
         ON CONFLICT(template_set_id) DO UPDATE SET ...
       SENÃO:
         DELETE FROM template_set_latest_references WHERE template_set_id = templateSetId
```

#### Propriedades Garantidas pelo Algoritmo

1. **Cronologia real:** a referência sempre vem da sessão `COMPLETED` **cronologicamente mais recente**, nunca simplesmente da última sessão editada.
2. **Sessões interrompidas isoladas:** `IN_PROGRESS` e `INTERRUPTED` nunca são elegíveis (`ws.status = 'COMPLETED'`).
3. **Preservação da prescrição original:** `workout_template_sets.initial_load` e `initial_reps` nunca são alterados nem apagados.
4. **Reversão segura:** se a única sessão concluída que gerou referência for excluída logicamente, a referência é removida e a próxima sessão volta a pré-preencher a prescrição inicial (`initial_load` / `initial_reps`).
5. **Determinismo total:** a chave de ordenação termina em `ss.id DESC`, impedindo qualquer resultado ambíguo em empates.

### `TX-07` — Retificação Auditada ou Exclusão Lógica de Sessão Antiga

- **Objetivo:** embora sessões `COMPLETED` sejam imutáveis para edições normais (`ERR-INT-002`), em fluxos explícitos de correção histórica autorizados pelo usuário (ex.: corrigir erro de digitação de carga/data em sessão antiga ou exclusão lógica):
- **Passos na transação:**
  1. Ler `beforeTemplateSetIds` = todos os `source_template_set_id` atualmente ligados à sessão alvo.
  2. Aplicar a correção autorizada (cargas/reps/data/status `deleted_at`) apenas na sessão alvo — **sem** tocar em outras sessões nem em `workout_template_sets`.
  3. Ler `afterTemplateSetIds` = todos os `source_template_set_id` após a alteração.
  4. Executar **`TX-06`** sobre `beforeTemplateSetIds ∪ afterTemplateSetIds` (consulta todas as demais sessões `COMPLETED`, encontra a cronologicamente mais recente e atualiza as referências).
  5. `COMMIT`.

### `TX-08` — Salvar Treino Livre como Novo Modelo (`PromoteFreeSessionToTemplate`)

- **Pré-condições:** Sessão com `creation_type = 'FREE'`, `deleted_at IS NULL`, contendo ao menos 1 exercício com ao menos 1 série executada (`executed_load != NULL` e `executed_reps != NULL`). Título do novo modelo válido (`>= 2` chars).
- **Passos na transação:**
  1. Criar **novo** `WorkoutTemplate` (`newTemplateId`, `title`, `structural_version = 1`, `status = 'ACTIVE'`, `created_from_session_id = freeSession.id`).
  2. Para cada `SessionExercise` ativo (ordenado por `display_order`): criar novo `WorkoutTemplateExercise` (novo UUID estável, fotografia preservada, `display_order = 1..N`).
  3. Para cada `SessionSet` elegível (`completion_status = 'COMPLETED' AND deleted_at IS NULL`, renumerado `1..M`): criar novo `WorkoutTemplateSet` usando:
     - `initial_load = sessionSet.executed_load`
     - `initial_reps = sessionSet.executed_reps`
     - `load_unit = sessionSet.load_unit`
  4. **Preservar a sessão livre original 100% intacta:** não alterar `creation_type`, `source_template_id`, `source_template_version`, `SessionExercise` nem `SessionSet` originais.
  5. `COMMIT`.

### `TX-09` — Calendário (`WeeklySchedule`, `CalendarDayOverride`) e Arquivamento de Modelo

- **Ao arquivar um `WorkoutTemplate`:**
  1. Atualizar `workout_templates`: `status = 'ARCHIVED'`, `archived_at = nowUtc`, `updated_at = nowUtc`.
  2. Desativar regras recorrentes ativas: `UPDATE weekly_schedules SET is_active = 0, updated_at = nowUtc WHERE template_id = :id AND deleted_at IS NULL`.
  3. Soft-delete apenas de agendamentos pontuais **futuros** (`calendar_date > todayLocalDate`) em `calendar_day_overrides`.
  4. **Jamais** alterar agendamentos passados nem `workout_sessions` concluídas.
  5. `COMMIT`.

### `TX-10` — Importação Atômica de Backup JSON (`MERGE_SKIP_EXISTING` / `REPLACE_ALL`)

- **Fase 1 (Fora da transação — 100% em memória):**
  - Parse JSON, verificação de `app === 'AcadMarjor'`, compatibilidade de `schemaVersion`, `counts`, `integrityHash`, validação de faixas/enums e verificação completa de foreign keys internas (`ERR-BKP-001..004`).
- **Fase 2 (Preparação):**
  - No modo `REPLACE_ALL`: exige dupla confirmação explícita + criação prévia de **safety snapshot** do arquivo `.db` (com `PRAGMA wal_checkpoint(TRUNCATE)`).
- **Fase 3 (Transação única `BEGIN IMMEDIATE`):**
  1. Se `REPLACE_ALL`: limpar tabelas de negócio na ordem inversa das FKs (sem tocar em `schema_migrations` e `backup_audit_logs`).
  2. Inserir na ordem topológica de dependências:
     `exercises` → `workout_templates` → `workout_template_exercises` → `workout_template_sets` → `workout_sessions` → `session_exercises` → `session_sets` → `weekly_schedules` → `calendar_day_overrides`.
  3. No modo `MERGE_SKIP_EXISTING`: pular UUIDs existentes e check-ins com assinatura canônica duplicada (`session_date + completed_at + source_template_id + digest de séries`), garantindo **0 duplicações** e **nenhuma sobrescrita de histórico**.
  4. Executar **`RebuildAllLatestReferences()`** (`TX-06` para todos os `workout_template_sets` ativos).
  5. Executar **`PRAGMA foreign_key_check;`** (qualquer inconsistência dispara `ROLLBACK` imediato).
  6. Registrar evento em `backup_audit_logs` (`status = 'SUCCESS'`) e `COMMIT`.
- **Falha:** `ROLLBACK` total (e restauração do safety snapshot caso seja falha de arquivo no `REPLACE_ALL`), gravando log `status = 'ROLLED_BACK'` fora da transação revertida.
