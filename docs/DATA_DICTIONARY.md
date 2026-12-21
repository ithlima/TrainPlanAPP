# DATA_DICTIONARY — Dicionário Completo de Dados

> **Projeto:** AcadMarjor
> **Missão:** Missão 003 (Arquitetura Modular e Modelo de Dados Completo)
> **Status:** Especificação completa (nenhum código ou banco implementado ainda)
> **Documentos relacionados:** [ARCHITECTURE.md](./ARCHITECTURE.md) · [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) · [TRANSACTIONAL_OPERATIONS.md](./TRANSACTIONAL_OPERATIONS.md)

---

## 1. Convenções Gerais de Tipos e Domínios

| Convenção           | Tipo SQLite | Tipo TypeScript (Domínio)       | Regra                                                                                                |
| :------------------ | :---------- | :------------------------------ | :--------------------------------------------------------------------------------------------------- |
| Identificador único | `TEXT`      | `string` (UUID v4 / branded ID) | Gerado offline no dispositivo.                                                                       |
| Data civil local    | `TEXT`      | `CivilDate` (`YYYY-MM-DD`)      | Sem fuso UTC; usado no calendário e agrupamento diário.                                              |
| Horário civil local | `TEXT`      | `LocalTime` (`HH:MM:SS`)        | Fotografado no momento de início da sessão.                                                          |
| Timestamp técnico   | `TEXT`      | `IsoUtcTimestamp`               | ISO-8601 UTC (`YYYY-MM-DDTHH:mm:ss.sssZ`).                                                           |
| Carga               | `REAL`      | `number`                        | Decimal `>= 0` e `<= 2000`, normalizado até 2 casas decimais.                                        |
| Repetições          | `INTEGER`   | `number`                        | Inteiro estritamente positivo (`1..999`).                                                            |
| Unidade de carga    | `TEXT`      | `'kg' \| 'lb'`                  | Sempre explícita; nunca somar unidades distintas sem conversão.                                      |
| Modalidade de carga | `TEXT`      | `LoadModality`                  | `'EXTERNAL_TOTAL' \| 'EXTERNAL_UNILATERAL' \| 'BODYWEIGHT' \| 'BODYWEIGHT_PLUS_LOAD' \| 'ASSISTED'`. |
| Exclusão lógica     | `TEXT NULL` | `IsoUtcTimestamp \| null`       | `NULL` = registro ativo na lógica de negócio.                                                        |

---

## 2. Separação Semântica e Física: Planejado vs. Referência vs. Executado

| Conceito                            | Onde Reside                                                            | O que Representa                                                                                     | Pode ser Sobrescrito?                                                                                     |
| :---------------------------------- | :--------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------- |
| **Prescrição Inicial do Modelo**    | `workout_template_sets` (`initial_load`, `initial_reps`)               | Configuração original feita pelo usuário no modelo.                                                  | **Nunca** pela atualização automática de referência. Somente por edição explícita do modelo pelo usuário. |
| **Última Referência Executada**     | `template_set_latest_references` (`latest_load`, `latest_reps`)        | Último resultado `COMPLETED` cronologicamente mais recente da série correspondente do modelo.        | **Sim**, exclusivamente pelo algoritmo determinístico (`TX-06`). Jamais altera `workout_template_sets`.   |
| **Planejado Fotografado na Sessão** | `session_sets` (`planned_load`, `planned_reps`, `planned_source`)      | Valor sugerido no momento em que a sessão foi criada (vindo da referência ou da prescrição inicial). | **Não** após criação da sessão.                                                                           |
| **Executado na Sessão**             | `session_sets` (`executed_load`, `executed_reps`, `completion_status`) | Resultado real feito pelo usuário naquela data.                                                      | Livre enquanto `IN_PROGRESS`; imutável após `COMPLETED` (exceto retificação explícita `TX-07`).           |

---

## 3. Dicionário das 12 Tabelas

### 3.1 `exercises` (Entidade: `Exercise`)

| Coluna              | SQLite | Domínio                   | Nulo | Padrão     | Chave / Restrição         | Descrição Semântica                                   |
| :------------------ | :----- | :------------------------ | :--: | :--------- | :------------------------ | :---------------------------------------------------- |
| `id`                | `TEXT` | `ExerciseId`              | Não  | —          | `PK`                      | UUID estável do exercício.                            |
| `name`              | `TEXT` | `string`                  | Não  | —          | `len 2..80`               | Nome exibido (ex.: `Búlgaro`).                        |
| `normalized_name`   | `TEXT` | `string`                  | Não  | —          | `UQ` parcial ativo        | Nome em minúsculas, sem acentos e espaços colapsados. |
| `muscle_group`      | `TEXT` | `string`                  | Não  | —          | `len 2..50`               | Grupo muscular (sugerido ou livre).                   |
| `equipment`         | `TEXT` | `string`                  | Não  | —          | `len 2..50`               | Equipamento (sugerido ou livre).                      |
| `load_modality`     | `TEXT` | `LoadModality`            | Não  | —          | `CHECK enum`              | Modalidade de carga (ex.: unilateral, peso corporal). |
| `default_load_unit` | `TEXT` | `LoadUnit`                | Não  | `'kg'`     | `IN ('kg','lb')`          | Unidade padrão herdada ao adicionar em novos treinos. |
| `status`            | `TEXT` | `'ACTIVE' \| 'ARCHIVED'`  | Não  | `'ACTIVE'` | `CHECK enum`              | Estado de uso no catálogo.                            |
| `notes`             | `TEXT` | `string \| null`          | Sim  | `NULL`     | `len <= 500`              | Observações técnicas opcionais do exercício.          |
| `created_at`        | `TEXT` | `IsoUtcTimestamp`         | Não  | —          | —                         | Data/hora de criação.                                 |
| `updated_at`        | `TEXT` | `IsoUtcTimestamp`         | Não  | —          | —                         | Data/hora da última alteração.                        |
| `archived_at`       | `TEXT` | `IsoUtcTimestamp \| null` | Sim  | `NULL`     | Obrigatório se `ARCHIVED` | Momento do arquivamento.                              |
| `deleted_at`        | `TEXT` | `IsoUtcTimestamp \| null` | Sim  | `NULL`     | Soft delete               | Preenchido apenas em exclusão lógica excepcional.     |

### 3.2 `workout_templates` (Entidade: `WorkoutTemplate`)

| Coluna                    | SQLite    | Domínio                             | Nulo | Padrão    | Chave / Restrição         | Descrição Semântica                                     |
| :------------------------ | :-------- | :---------------------------------- | :--: | :-------- | :------------------------ | :------------------------------------------------------ |
| `id`                      | `TEXT`    | `WorkoutTemplateId`                 | Não  | —         | `PK`                      | UUID do modelo de treino.                               |
| `title`                   | `TEXT`    | `string`                            | Não  | —         | `len 2..100` se ≠ `DRAFT` | Título (ex.: `Treino 1 — Quadríceps`).                  |
| `structural_version`      | `INTEGER` | `number`                            | Não  | `1`       | `>= 1`                    | Incrementado apenas após mudança estrutural confirmada. |
| `status`                  | `TEXT`    | `'DRAFT' \| 'ACTIVE' \| 'ARCHIVED'` | Não  | `'DRAFT'` | `CHECK enum`              | Estado do modelo na biblioteca.                         |
| `created_from_session_id` | `TEXT`    | `WorkoutSessionId \| null`          | Sim  | `NULL`    | Ref. lógica               | ID da sessão livre que originou este modelo (`TX-08`).  |
| `notes`                   | `TEXT`    | `string \| null`                    | Sim  | `NULL`    | `len <= 500`              | Observações opcionais da ficha.                         |
| `created_at`              | `TEXT`    | `IsoUtcTimestamp`                   | Não  | —         | —                         | Data/hora de criação.                                   |
| `updated_at`              | `TEXT`    | `IsoUtcTimestamp`                   | Não  | —         | —                         | Data/hora da última atualização.                        |
| `archived_at`             | `TEXT`    | `IsoUtcTimestamp \| null`           | Sim  | `NULL`    | Obrigatório se `ARCHIVED` | Momento do arquivamento.                                |
| `deleted_at`              | `TEXT`    | `IsoUtcTimestamp \| null`           | Sim  | `NULL`    | Soft delete               | Exclusão lógica (ex.: descarte de `DRAFT`).             |

### 3.3 `workout_template_exercises` (Entidade: `WorkoutTemplateExercise`)

| Coluna                   | SQLite    | Domínio                   | Nulo | Padrão | Chave / Restrição             | Descrição Semântica                                   |
| :----------------------- | :-------- | :------------------------ | :--: | :----- | :---------------------------- | :---------------------------------------------------- |
| `id`                     | `TEXT`    | `TemplateExerciseId`      | Não  | —      | `PK`                          | ID **estável** do exercício dentro do modelo.         |
| `template_id`            | `TEXT`    | `WorkoutTemplateId`       | Não  | —      | `FK` → `workout_templates.id` | Modelo proprietário.                                  |
| `exercise_id`            | `TEXT`    | `ExerciseId`              | Não  | —      | `FK` → `exercises.id`         | Exercício de origem no catálogo.                      |
| `exercise_name_snapshot` | `TEXT`    | `string`                  | Não  | —      | `len 2..80`                   | Nome fotografado para histórico estrutural.           |
| `muscle_group_snapshot`  | `TEXT`    | `string`                  | Não  | —      | —                             | Grupo muscular fotografado.                           |
| `equipment_snapshot`     | `TEXT`    | `string`                  | Não  | —      | —                             | Equipamento fotografado.                              |
| `load_modality_snapshot` | `TEXT`    | `LoadModality`            | Não  | —      | `CHECK enum`                  | Modalidade de carga fotografada.                      |
| `default_unit_snapshot`  | `TEXT`    | `LoadUnit`                | Não  | —      | `IN ('kg','lb')`              | Unidade padrão fotografada.                           |
| `display_order`          | `INTEGER` | `number`                  | Não  | —      | `>= 1`, `UQ` c/ `template_id` | Ordem de exibição no modelo (`1..N`).                 |
| `notes`                  | `TEXT`    | `string \| null`          | Sim  | `NULL` | `len <= 500`                  | Notas específicas deste exercício no modelo.          |
| `created_at`             | `TEXT`    | `IsoUtcTimestamp`         | Não  | —      | —                             | Criação.                                              |
| `updated_at`             | `TEXT`    | `IsoUtcTimestamp`         | Não  | —      | —                             | Última atualização.                                   |
| `deleted_at`             | `TEXT`    | `IsoUtcTimestamp \| null` | Sim  | `NULL` | Soft delete                   | Remoção estrutural confirmada (preserva FKs antigas). |

### 3.4 `workout_template_sets` (Entidade: `WorkoutTemplateSet`)

| Coluna                 | SQLite    | Domínio                   | Nulo | Padrão | Chave / Restrição                      | Descrição Semântica                                       |
| :--------------------- | :-------- | :------------------------ | :--: | :----- | :------------------------------------- | :-------------------------------------------------------- |
| `id`                   | `TEXT`    | `TemplateSetId`           | Não  | —      | `PK`                                   | ID **estável** da série no modelo.                        |
| `template_exercise_id` | `TEXT`    | `TemplateExerciseId`      | Não  | —      | `FK` → `workout_template_exercises.id` | Exercício pai no modelo.                                  |
| `set_order`            | `INTEGER` | `number`                  | Não  | —      | `>= 1`, `UQ` c/ `template_exercise_id` | Ordem da série (`1..M`).                                  |
| `initial_load`         | `REAL`    | `number`                  | Não  | —      | `0..2000`                              | **Carga inicialmente configurada** (prescrição original). |
| `initial_reps`         | `INTEGER` | `number`                  | Não  | —      | `1..999`                               | **Repetições inicialmente configuradas**.                 |
| `load_unit`            | `TEXT`    | `LoadUnit`                | Não  | —      | `IN ('kg','lb')`                       | Unidade explícita da prescrição inicial.                  |
| `created_at`           | `TEXT`    | `IsoUtcTimestamp`         | Não  | —      | —                                      | Criação.                                                  |
| `updated_at`           | `TEXT`    | `IsoUtcTimestamp`         | Não  | —      | —                                      | Última alteração explícita pelo usuário.                  |
| `deleted_at`           | `TEXT`    | `IsoUtcTimestamp \| null` | Sim  | `NULL` | Soft delete                            | Série removida estruturalmente com confirmação.           |

### 3.5 `template_set_latest_references` (Entidade: `TemplateSetLatestReference`)

| Coluna                  | SQLite    | Domínio            | Nulo | Padrão | Chave / Restrição                           | Descrição Semântica                                     |
| :---------------------- | :-------- | :----------------- | :--: | :----- | :------------------------------------------ | :------------------------------------------------------ |
| `template_set_id`       | `TEXT`    | `TemplateSetId`    | Não  | —      | `PK`, `FK 1:1` → `workout_template_sets.id` | Série do modelo à qual esta referência pertence.        |
| `latest_load`           | `REAL`    | `number`           | Não  | —      | `0..2000`                                   | Última carga executada (sessão concluída mais recente). |
| `latest_reps`           | `INTEGER` | `number`           | Não  | —      | `1..999`                                    | Últimas repetições executadas.                          |
| `load_unit`             | `TEXT`    | `LoadUnit`         | Não  | —      | `IN ('kg','lb')`                            | Unidade efetivamente usada nessa execução.              |
| `execution_date`        | `TEXT`    | `CivilDate`        | Não  | —      | `YYYY-MM-DD`                                | Data civil da execução que gerou a referência.          |
| `executed_at`           | `TEXT`    | `IsoUtcTimestamp`  | Não  | —      | —                                           | Timestamp de conclusão da sessão de origem.             |
| `source_session_id`     | `TEXT`    | `WorkoutSessionId` | Não  | —      | `FK` → `workout_sessions.id`                | Sessão concluída de origem.                             |
| `source_session_set_id` | `TEXT`    | `SessionSetId`     | Não  | —      | `FK` → `session_sets.id`                    | Série executada exata de origem.                        |
| `updated_at`            | `TEXT`    | `IsoUtcTimestamp`  | Não  | —      | —                                           | Momento da última reconciliação (`TX-06`).              |

### 3.6 `weekly_schedules` (Entidade: `WeeklySchedule`)

| Coluna          | SQLite    | Domínio                     | Nulo | Padrão | Chave / Restrição             | Descrição Semântica                                      |
| :-------------- | :-------- | :-------------------------- | :--: | :----- | :---------------------------- | :------------------------------------------------------- |
| `id`            | `TEXT`    | `WeeklyScheduleId`          | Não  | —      | `PK`                          | UUID da regra semanal.                                   |
| `day_of_week`   | `INTEGER` | `0..6`                      | Não  | —      | `BETWEEN 0 AND 6`             | `0 = Domingo`, `1 = Segunda`, ..., `6 = Sábado`.         |
| `entry_type`    | `TEXT`    | `'WORKOUT' \| 'REST'`       | Não  | —      | `CHECK enum`                  | Treino programado ou descanso recorrente.                |
| `template_id`   | `TEXT`    | `WorkoutTemplateId \| null` | Sim  | `NULL` | `FK` → `workout_templates.id` | Obrigatório se `'WORKOUT'`; `NULL` se `'REST'`.          |
| `display_order` | `INTEGER` | `number`                    | Não  | `1`    | `>= 1`                        | Ordem quando há mais de 1 treino no mesmo dia da semana. |
| `is_active`     | `INTEGER` | `boolean`                   | Não  | `1`    | `IN (0, 1)`                   | Ativa/desativa a recorrência sem apagar histórico.       |
| `notes`         | `TEXT`    | `string \| null`            | Sim  | `NULL` | `len <= 250`                  | Observação opcional.                                     |
| `created_at`    | `TEXT`    | `IsoUtcTimestamp`           | Não  | —      | —                             | Criação.                                                 |
| `updated_at`    | `TEXT`    | `IsoUtcTimestamp`           | Não  | —      | —                             | Atualização.                                             |
| `deleted_at`    | `TEXT`    | `IsoUtcTimestamp \| null`   | Sim  | `NULL` | Soft delete                   | Exclusão lógica da regra.                                |

### 3.7 `calendar_day_overrides` (Entidade complementar: `CalendarDayOverride`)

| Coluna          | SQLite    | Domínio                             | Nulo | Padrão | Chave / Restrição             | Descrição Semântica                                           |
| :-------------- | :-------- | :---------------------------------- | :--: | :----- | :---------------------------- | :------------------------------------------------------------ |
| `id`            | `TEXT`    | `CalendarDayOverrideId`             | Não  | —      | `PK`                          | UUID da exceção/agendamento pontual.                          |
| `calendar_date` | `TEXT`    | `CivilDate`                         | Não  | —      | `YYYY-MM-DD`                  | Data civil específica.                                        |
| `override_type` | `TEXT`    | `'SCHEDULED_WORKOUT' \| 'REST_DAY'` | Não  | —      | `CHECK enum`                  | Agendamento avulso ou dia de descanso pontual.                |
| `template_id`   | `TEXT`    | `WorkoutTemplateId \| null`         | Sim  | `NULL` | `FK` → `workout_templates.id` | Obrigatório se `'SCHEDULED_WORKOUT'`; `NULL` se `'REST_DAY'`. |
| `display_order` | `INTEGER` | `number`                            | Não  | `1`    | `>= 1`                        | Ordem de exibição no dia.                                     |
| `notes`         | `TEXT`    | `string \| null`                    | Sim  | `NULL` | `len <= 250`                  | Observação (ex.: "Recuperação").                              |
| `created_at`    | `TEXT`    | `IsoUtcTimestamp`                   | Não  | —      | —                             | Criação.                                                      |
| `updated_at`    | `TEXT`    | `IsoUtcTimestamp`                   | Não  | —      | —                             | Atualização.                                                  |
| `deleted_at`    | `TEXT`    | `IsoUtcTimestamp \| null`           | Sim  | `NULL` | Soft delete                   | Exclusão lógica.                                              |

### 3.8 `workout_sessions` (Entidade: `WorkoutSession`)

| Coluna                    | SQLite    | Domínio                                         | Nulo | Padrão | Chave / Restrição                   | Descrição Semântica                                                         |
| :------------------------ | :-------- | :---------------------------------------------- | :--: | :----- | :---------------------------------- | :-------------------------------------------------------------------------- |
| `id`                      | `TEXT`    | `WorkoutSessionId`                              | Não  | —      | `PK`                                | UUID da sessão.                                                             |
| `session_date`            | `TEXT`    | `CivilDate`                                     | Não  | —      | `YYYY-MM-DD`                        | Data civil local do treino (base do calendário e cronologia).               |
| `started_at`              | `TEXT`    | `IsoUtcTimestamp`                               | Não  | —      | —                                   | Instante UTC de início.                                                     |
| `local_start_time`        | `TEXT`    | `LocalTime`                                     | Não  | —      | `HH:MM:SS`                          | Horário civil local fotografado no início.                                  |
| `completed_at`            | `TEXT`    | `IsoUtcTimestamp \| null`                       | Sim  | `NULL` | Obrigatório se `COMPLETED`          | Instante UTC de conclusão (Check-in).                                       |
| `timezone_offset_minutes` | `INTEGER` | `number`                                        | Não  | —      | —                                   | Offset de fuso horário em minutos no registro.                              |
| `status`                  | `TEXT`    | `'IN_PROGRESS' \| 'COMPLETED' \| 'INTERRUPTED'` | Não  | —      | `CHECK enum`, `UQ` p/ `IN_PROGRESS` | Apenas 1 `IN_PROGRESS` por vez. Só `COMPLETED` gera histórico e referência. |
| `creation_type`           | `TEXT`    | `'FREE' \| 'TEMPLATE_BASED'`                    | Não  | —      | `CHECK enum`                        | Define se foi treino livre ou baseado em modelo.                            |
| `source_template_id`      | `TEXT`    | `WorkoutTemplateId \| null`                     | Sim  | `NULL` | `FK` → `workout_templates.id`       | `NULL` se `FREE`; obrigatório se `TEMPLATE_BASED`.                          |
| `source_template_version` | `INTEGER` | `number \| null`                                | Sim  | `NULL` | `>= 1` se `TEMPLATE_BASED`          | Versão estrutural do modelo fotografada na criação.                         |
| `workout_title_snapshot`  | `TEXT`    | `string`                                        | Não  | —      | `len 1..100`                        | Nome do treino fotografado naquele momento.                                 |
| `notes`                   | `TEXT`    | `string \| null`                                | Sim  | `NULL` | `len <= 500`                        | Observações gerais da sessão.                                               |
| `created_at`              | `TEXT`    | `IsoUtcTimestamp`                               | Não  | —      | —                                   | Criação.                                                                    |
| `updated_at`              | `TEXT`    | `IsoUtcTimestamp`                               | Não  | —      | —                                   | Última atualização (auto-save ou retificação).                              |
| `deleted_at`              | `TEXT`    | `IsoUtcTimestamp \| null`                       | Sim  | `NULL` | Soft delete                         | Exclusão lógica auditada (dispara `TX-06`).                                 |

### 3.9 `session_exercises` (Entidade: `SessionExercise`)

| Coluna                        | SQLite    | Domínio                      | Nulo | Padrão | Chave / Restrição                      | Descrição Semântica                              |
| :---------------------------- | :-------- | :--------------------------- | :--: | :----- | :------------------------------------- | :----------------------------------------------- |
| `id`                          | `TEXT`    | `SessionExerciseId`          | Não  | —      | `PK`                                   | UUID do exercício na sessão.                     |
| `session_id`                  | `TEXT`    | `WorkoutSessionId`           | Não  | —      | `FK` → `workout_sessions.id`           | Sessão proprietária.                             |
| `exercise_id`                 | `TEXT`    | `ExerciseId`                 | Não  | —      | `FK` → `exercises.id`                  | Identificação do exercício original do catálogo. |
| `source_template_exercise_id` | `TEXT`    | `TemplateExerciseId \| null` | Sim  | `NULL` | `FK` → `workout_template_exercises.id` | Origem estrutural no modelo, quando existir.     |
| `exercise_name_snapshot`      | `TEXT`    | `string`                     | Não  | —      | `len 2..80`                            | **Nome fotografado** no momento da sessão.       |
| `muscle_group_snapshot`       | `TEXT`    | `string`                     | Não  | —      | —                                      | Grupo muscular fotografado.                      |
| `equipment_snapshot`          | `TEXT`    | `string`                     | Não  | —      | —                                      | Equipamento fotografado.                         |
| `load_modality_snapshot`      | `TEXT`    | `LoadModality`               | Não  | —      | `CHECK enum`                           | Modalidade de carga fotografada.                 |
| `display_order`               | `INTEGER` | `number`                     | Não  | —      | `>= 1`, `UQ` c/ `session_id`           | Ordem de execução (`1..N`).                      |
| `notes`                       | `TEXT`    | `string \| null`             | Sim  | `NULL` | `len <= 500`                           | Observações do exercício nesta sessão.           |
| `created_at`                  | `TEXT`    | `IsoUtcTimestamp`            | Não  | —      | —                                      | Criação.                                         |
| `updated_at`                  | `TEXT`    | `IsoUtcTimestamp`            | Não  | —      | —                                      | Atualização.                                     |
| `deleted_at`                  | `TEXT`    | `IsoUtcTimestamp \| null`    | Sim  | `NULL` | Soft delete                            | Removido durante execução ou retificação.        |

### 3.10 `session_sets` (Entidade: `SessionSet`)

| Coluna                   | SQLite    | Domínio                                 | Nulo | Padrão      | Chave / Restrição                                       | Descrição Semântica                                                  |
| :----------------------- | :-------- | :-------------------------------------- | :--: | :---------- | :------------------------------------------------------ | :------------------------------------------------------------------- |
| `id`                     | `TEXT`    | `SessionSetId`                          | Não  | —           | `PK`                                                    | UUID da série da sessão.                                             |
| `session_exercise_id`    | `TEXT`    | `SessionExerciseId`                     | Não  | —           | `FK` → `session_exercises.id`                           | Exercício pai na sessão.                                             |
| `set_number`             | `INTEGER` | `number`                                | Não  | —           | `>= 1`, `UQ` c/ `session_exercise_id`                   | Número sequencial da série (`1..M`).                                 |
| `planned_load`           | `REAL`    | `number \| null`                        | Sim  | `NULL`      | `0..2000`                                               | Carga sugerida/planejada no início da sessão.                        |
| `planned_reps`           | `INTEGER` | `number \| null`                        | Sim  | `NULL`      | `1..999`                                                | Repetições sugeridas/planejadas no início da sessão.                 |
| `planned_source`         | `TEXT`    | `PlannedSource`                         | Não  | `'NONE'`    | `IN ('INITIAL_PRESCRIPTION','LATEST_REFERENCE','NONE')` | Origem auditável do pré-preenchimento.                               |
| `executed_load`          | `REAL`    | `number \| null`                        | Sim  | `NULL`      | `0..2000` (obrig. se `COMPLETED`)                       | **Carga efetivamente executada**.                                    |
| `executed_reps`          | `INTEGER` | `number \| null`                        | Sim  | `NULL`      | `1..999` (obrig. se `COMPLETED`)                        | **Repetições efetivamente executadas**.                              |
| `load_unit`              | `TEXT`    | `LoadUnit`                              | Não  | —           | `IN ('kg','lb')`                                        | Unidade explícita da série.                                          |
| `source_template_set_id` | `TEXT`    | `TemplateSetId \| null`                 | Sim  | `NULL`      | `FK` → `workout_template_sets.id`                       | Série de origem no modelo (`NULL` em séries extras ou treino livre). |
| `completion_status`      | `TEXT`    | `'PENDING' \| 'COMPLETED' \| 'SKIPPED'` | Não  | `'PENDING'` | `CHECK enum`                                            | Estado de conclusão da série.                                        |
| `completed_at`           | `TEXT`    | `IsoUtcTimestamp \| null`               | Sim  | `NULL`      | Obrigatório se `COMPLETED`                              | Instante de conclusão da série.                                      |
| `notes`                  | `TEXT`    | `string \| null`                        | Sim  | `NULL`      | `len <= 250`                                            | Nota individual da série.                                            |
| `created_at`             | `TEXT`    | `IsoUtcTimestamp`                       | Não  | —           | —                                                       | Criação.                                                             |
| `updated_at`             | `TEXT`    | `IsoUtcTimestamp`                       | Não  | —           | —                                                       | Última edição.                                                       |
| `deleted_at`             | `TEXT`    | `IsoUtcTimestamp \| null`               | Sim  | `NULL`      | Soft delete                                             | Removida na execução ou retificação.                                 |

### 3.11 `backup_audit_logs` (Entidade complementar: `BackupAuditLog`)

| Coluna                 | SQLite    | Domínio                                    | Nulo | Padrão | Chave / Restrição | Descrição Semântica                                            |
| :--------------------- | :-------- | :----------------------------------------- | :--: | :----- | :---------------- | :------------------------------------------------------------- |
| `id`                   | `TEXT`    | `string`                                   | Não  | —      | `PK`              | UUID do evento de auditoria.                                   |
| `operation_type`       | `TEXT`    | `BackupOperationType`                      | Não  | —      | `CHECK enum`      | `EXPORT_JSON`, `EXPORT_CSV`, `IMPORT_MERGE`, `IMPORT_REPLACE`. |
| `backup_version`       | `TEXT`    | `string \| null`                           | Sim  | `NULL` | —                 | Versão do formato de backup.                                   |
| `schema_version`       | `INTEGER` | `number`                                   | Não  | —      | —                 | Versão do schema SQLite no momento da operação.                |
| `integrity_hash`       | `TEXT`    | `string \| null`                           | Sim  | `NULL` | —                 | Hash SHA-256 do payload JSON.                                  |
| `records_summary_json` | `TEXT`    | `string`                                   | Não  | —      | JSON              | Contagem por entidade (exportados/novos/ignorados).            |
| `status`               | `TEXT`    | `'SUCCESS' \| 'REJECTED' \| 'ROLLED_BACK'` | Não  | —      | `CHECK enum`      | Desfecho operacional.                                          |
| `error_code`           | `TEXT`    | `string \| null`                           | Sim  | `NULL` | —                 | Código `ERR-BKP-*` ou `ERR-INT-*` quando aplicável.            |
| `created_at`           | `TEXT`    | `IsoUtcTimestamp`                          | Não  | —      | —                 | Data/hora do evento.                                           |

### 3.12 `schema_migrations` (Entidade complementar: `SchemaMigration`)

| Coluna              | SQLite    | Domínio           | Nulo | Padrão | Chave / Restrição | Descrição Semântica                                |
| :------------------ | :-------- | :---------------- | :--: | :----- | :---------------- | :------------------------------------------------- |
| `version`           | `INTEGER` | `number`          | Não  | —      | `PK`, `>= 1`      | Número sequencial da migração.                     |
| `name`              | `TEXT`    | `string`          | Não  | —      | `UNIQUE`          | Nome descritivo (ex.: `0001_initial_schema`).      |
| `checksum_sha256`   | `TEXT`    | `string`          | Não  | —      | —                 | Hash do conteúdo SQL para detecção de adulteração. |
| `applied_at`        | `TEXT`    | `IsoUtcTimestamp` | Não  | —      | —                 | Momento da aplicação.                              |
| `execution_time_ms` | `INTEGER` | `number`          | Não  | —      | `>= 0`            | Tempo de execução em ms.                           |
