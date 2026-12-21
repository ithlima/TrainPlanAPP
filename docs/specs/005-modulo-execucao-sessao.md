# Spec 005 — Módulo 5: Execução de Sessão

- **Status:** Implementada na Missão 008 (especificada na Missão 002)
- **Missão:** Missão 002
- **Requisitos Relacionados:** `RF-11`, `REQ-EXS-01`..`REQ-EXS-06`, `RNF-01`..`RNF-08`
- **ADRs Relacionados:** `ADR-0001`, `ADR-0002`, `ADR-0003`, `ADR-0004`, `ADR-0005`

## 1. Especificação

- **Objetivo:** Permitir que o usuário edite livremente cada série durante a execução da sessão — carga, repetições, quantidade/ordem de séries, marcação de conclusão e observações — com auto-save local contínuo e isolamento total em relação ao modelo de origem e ao histórico consolidado.
- **Escopo incluído:**
  - Edição individual de **carga** e **repetições** de cada série.
  - Adicionar, remover e reordenar **séries** (e exercícios) apenas dentro da sessão atual.
  - Marcação/desmarcação individual de série concluída (`isCompleted`).
  - **Observações** opcionais da sessão inteira, por exercício e/ou por série.
  - **Auto-save local** automático no SQLite a cada alteração confirmada, com recuperação após fechamento abrupto do app.
  - Opção explícita de **descartar sessão** em andamento com confirmação.
- **Fora de escopo:**
  - Alterar o modelo de origem automaticamente durante a execução.
  - Contabilizar sessão `IN_PROGRESS` em histórico, calendário de realizados ou gráficos.
- **Contratos conceituais por camada:**
  - `src/domain/`: operações puras de mutação controlada da sessão `IN_PROGRESS` (atualizar carga/reps, validar valores antes de marcar concluída, adicionar/remover/reordenar séries com renumeração contínua, atualizar observações, calcular contador de séries concluídas).
  - `src/services/`: `SessionExecutionService` persistindo alterações de forma incremental no SQLite apenas enquanto `status === 'IN_PROGRESS'`.
  - `src/persistence/`: atualização parametrizada de `workout_sessions`, `session_exercises` e `session_sets` bloqueando escrita caso `status === 'COMPLETED'`.
  - `app/` e `src/ui/`: tela de execução com lista de exercícios, grade clara de séries (`Sugestão`, `Carga`, `Reps`, `Feito`), campo de observações, indicador de progresso e atalho para `Concluir / Check-in`.

## 2. Requisitos

- Cobertura integral de `REQ-EXS-01` a `REQ-EXS-06` (ver [REQUIREMENTS.md](../REQUIREMENTS.md)).

## 3. Regras de Negócio

- `RN-M05-01` a `RN-M05-05` (ver [BUSINESS_RULES.md](../BUSINESS_RULES.md)).
- **Invariantes verificadas:**
  - Imutabilidade do histórico: nenhuma operação de execução é permitida em sessões `COMPLETED` (`ERR-INT-002`).
  - Isolamento de modelo vs. sessões antigas: mudanças na sessão afetam apenas os registros da sessão em andamento.
  - Separação planejado vs. executado: somente séries marcadas como `isCompleted = true` são candidatas a resultado executado no Check-in.
  - Referência Mais Recente: **não** é atualizada pelo auto-save durante a execução.
- **Casos de borda e erros:**
  - Repetições `0`, negativas ou decimais (`ERR-VAL-003`) impedem marcar série como concluída.
  - Carga negativa (`ERR-VAL-004`) impede marcar série como concluída.
  - App fechado/encerrado pelo SO (`ERR-INT-003`): sessão recuperada integralmente ao reabrir.
  - Limite de caracteres em observações (`ERR-VAL-006`).
  - Remoção de todas as séries de um exercício ou de todos os exercícios: permitida na execução, mas bloqueada no Check-in (`ERR-DOM-004`).

## 4. Critérios de Aceitação

- `CA-M05-01` a `CA-M05-06` (em [ACCEPTANCE_CRITERIA.md](../ACCEPTANCE_CRITERIA.md)) e fluxo `FL-08` (em [USER_FLOWS.md](../USER_FLOWS.md)).

## 5. Testes

| Tipo                       | Escopo Planejado                   | O que valida                                                                | Critério / Regra                    |
| :------------------------- | :--------------------------------- | :-------------------------------------------------------------------------- | :---------------------------------- |
| Domínio (unitário)         | Mutações puras de `WorkoutSession` | Individualidade de série, renumeração, validação carga/reps, contador       | `RN-M05-01..03`, `ERR-VAL-003..004` |
| Serviço (integração)       | `SessionExecutionService`          | Auto-save local, bloqueio em `COMPLETED`, descarte seguro                   | `RN-M05-04..05`, `ERR-INT-002`      |
| Persistência / Integridade | Repositório de execução            | Recuperação após reinício, isolamento total do modelo de origem             | `CA-M05-01..04`                     |
| Interface (RNTL)           | Tela de Execução                   | Edição de carga/reps, adicionar/remover série, observações e check de série | `CA-M05-01..03`, `CA-M05-06`        |
