# Spec 004 — Módulo 4: Registro de Treinos

- **Status:** Implementada na Missão 008 (especificada na Missão 002)
- **Missão:** Missão 002
- **Requisitos Relacionados:** `RF-09`, `RF-10`, `RF-13`, `REQ-RT-01`..`REQ-RT-05`, `RNF-01`..`RNF-08`
- **ADRs Relacionados:** `ADR-0001`, `ADR-0002`, `ADR-0003`, `ADR-0004`, `ADR-0005`

## 1. Especificação

- **Objetivo:** Oferecer as duas entradas obrigatórias para iniciar o registro de uma sessão de treino — **Opção A: `Adicionar novo treino`** (montar do zero sem modelo) e **Opção B: `Adicionar treino`** (selecionar modelo salvo já pré-preenchido) — com proteção contra colisão com sessão já em andamento.
- **Escopo incluído:**
  - **Opção A — `Adicionar novo treino`:** inicia sessão `IN_PROGRESS` com `sourceTemplateId = null`, título opcional/padrão com data e lista vazia pronta para receber exercícios.
  - **Opção B — `Adicionar treino`:** lista modelos `ACTIVE` (com busca), gera snapshot independente vinculado a `sourceTemplateId` + `sourceTemplateTitleSnapshot`, e pré-preenche cada série pela `Referência Mais Recente` (quando existir) ou pelos valores planejados do modelo (no primeiro uso).
  - Ajuste opcional da data civil local (`YYYY-MM-DD`) e horário inicial (suportando lançamento retroativo).
  - Proteção quando já existe uma sessão `IN_PROGRESS` (`Retomar`, `Concluir` ou `Descartar e iniciar nova`).
- **Fora de escopo:**
  - Iniciar automaticamente mais de uma sessão `IN_PROGRESS` em paralelo.
  - Gravar valores pré-preenchidos como já executados antes da ação do usuário e do Check-in.
- **Contratos conceituais por camada:**
  - `src/domain/`: entidade `WorkoutSession` (`status: IN_PROGRESS|COMPLETED`, `sourceTemplateId`, `sourceTemplateTitleSnapshot`, `sessionDate`, `startedAt`, `completedAt`, `notes`, `exercises[]`), `SessionExercise` (snapshot de exercício + posição + observação), `SessionSet` (`setNumber`, `suggestedReps`, `suggestedLoad`, `suggestionSource: TEMPLATE|LATEST_REFERENCE|NONE`, `reps`, `load`, `loadUnit`, `isCompleted`, `notes`); função pura de criação de snapshot a partir de modelo + referência.
  - `src/services/`: `StartSessionService` (`startBlankSession`, `startFromTemplate`, `getActiveSession`, `discardActiveSession`).
  - `src/persistence/`: tabelas `workout_sessions`, `session_exercises`, `session_sets` e `SqliteWorkoutSessionRepository`.
  - `app/` e `src/ui/`: ações claras `Adicionar novo treino` e `Adicionar treino`, seletor de modelos ativos, ajuste opcional de data e modal de conflito de sessão em andamento (`ERR-DOM-003`).

## 2. Requisitos

- Cobertura integral de `REQ-RT-01` a `REQ-RT-05` (ver [REQUIREMENTS.md](../REQUIREMENTS.md)).

## 3. Regras de Negócio

- `RN-M04-01` a `RN-M04-04` (ver [BUSINESS_RULES.md](../BUSINESS_RULES.md)).
- **Invariantes verificadas:**
  - Imutabilidade do histórico: iniciar nova sessão nunca altera sessões `COMPLETED`.
  - Isolamento de modelo vs. sessões antigas: snapshot é gravado independentemente do modelo no momento da abertura.
  - Separação planejado vs. executado: todo `SessionSet` recém-criado nasce com `isCompleted = false` e origem clara (`TEMPLATE` ou `LATEST_REFERENCE`).
  - Referência Mais Recente: é apenas **lida** aqui; nunca atualizada ao iniciar sessão.
- **Casos de borda e erros:**
  - Sessão `IN_PROGRESS` já aberta (`ERR-DOM-003`).
  - Nenhum modelo ativo disponível para `Adicionar treino`: orienta criar modelo ou usar `Adicionar novo treino`.
  - Modelo editado após a criação da referência: séries compatíveis usam referência; novas séries usam valor planejado do modelo.
  - Data retroativa definida pelo usuário (`YYYY-MM-DD`).

## 4. Critérios de Aceitação

- `CA-M04-01` a `CA-M04-05` (em [ACCEPTANCE_CRITERIA.md](../ACCEPTANCE_CRITERIA.md)) e fluxos `FL-06` e `FL-07` (em [USER_FLOWS.md](../USER_FLOWS.md)).

## 5. Testes

| Tipo                       | Escopo Planejado                 | O que valida                                                             | Critério / Regra               |
| :------------------------- | :------------------------------- | :----------------------------------------------------------------------- | :----------------------------- |
| Domínio (unitário)         | Builder de snapshot de sessão    | Precedência `LATEST_REFERENCE` > `TEMPLATE`, `isCompleted = false`       | `RN-M04-01..02`                |
| Serviço (integração)       | `StartSessionService`            | Sessão do zero vs. por modelo, conflito de sessão em andamento           | `CA-M04-01..04`, `ERR-DOM-003` |
| Persistência / Integridade | `SqliteWorkoutSessionRepository` | Snapshot isolado, `sessionDate` local `YYYY-MM-DD`                       | `RN-M04-04`, `CA-M04-05`       |
| Interface (RNTL)           | Tela de Registro de Treinos      | Opções `Adicionar novo treino` e `Adicionar treino`, diálogo de conflito | `CA-M04-01..04`                |
