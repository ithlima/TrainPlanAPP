# Spec 006 — Módulo 6: Check-in

- **Status:** Implementada na Missão 008 (especificada na Missão 002)
- **Missão:** Missão 002
- **Requisitos Relacionados:** `RF-12`, `RF-13`, `RF-14`, `REQ-CHK-01`..`REQ-CHK-07`, `RNF-01`..`RNF-08`
- **ADRs Relacionados:** `ADR-0001`, `ADR-0002`, `ADR-0003`, `ADR-0004`, `ADR-0005`

## 1. Especificação

- **Objetivo:** Consolidar formalmente a conclusão de uma sessão de treino via **Check-in atômico**, registrando de modo imutável data, horário, exercícios, séries executadas, cargas, repetições e modelo de origem (quando houver), além de atualizar automaticamente a **Referência Mais Recente** do modelo vinculado.
- **Escopo incluído:**
  - Resumo de confirmação pré-check-in (data, horário, exercícios, séries executadas, volume e pendências).
  - Tratamento explícito de séries não marcadas (`Voltar e revisar`, `Marcar pendentes como concluídas` ou `Concluir apenas as séries marcadas`).
  - Gravação atômica (`COMPLETED`) com data civil (`YYYY-MM-DD`), timestamps (`startedAt`, `completedAt`), snapshot dos exercícios, séries executadas, cargas, repetições, unidade, observações e referência opcional ao modelo (`sourceTemplateId` + `sourceTemplateTitleSnapshot`).
  - Atualização automática da `Referência Mais Recente` apenas para sessões vinculadas a modelo e cronologicamente mais recentes.
  - Idempotência contra duplo clique e bloqueio absoluto de edição pós-conclusão.
- **Fora de escopo:**
  - Gamificação social online, rankings externos ou envio de check-ins para servidores.
  - Edição destrutiva de sessões concluídas.
- **Contratos conceituais por camada:**
  - `src/domain/`: função pura `validateCheckInReadiness`, regra `shouldUpdateLatestReference(currentRefDate, newSessionDate)` e construção do objeto de referência mais recente somente com séries executadas.
  - `src/services/`: `CheckInService` coordenando a **transação SQLite única** (concluir sessão -> congelar snapshot -> vincular dia no calendário -> atualizar `template_latest_references` se elegível).
  - `src/persistence/`: execução transacional (`BEGIN`/`COMMIT`/`ROLLBACK`) envolvendo `workout_sessions`, `session_exercises`, `session_sets` e `template_latest_references`.
  - `app/` e `src/ui/`: diálogo de séries pendentes (`ERR-DOM-005`), resumo final de check-in, botão protegido contra duplo toque (`ERR-DOM-007`) e confirmação visual de conclusão.

## 2. Requisitos

- Cobertura integral de `REQ-CHK-01` a `REQ-CHK-07` (ver [REQUIREMENTS.md](../REQUIREMENTS.md)).

## 3. Regras de Negócio

- `RN-M06-01` a `RN-M06-06` (ver [BUSINESS_RULES.md](../BUSINESS_RULES.md)).
- **Invariantes verificadas:**
  - Imutabilidade do histórico: após `COMPLETED`, a sessão torna-se estritamente somente leitura (`ERR-INT-002`).
  - Isolamento de modelo vs. sessões antigas: snapshot de título e exercícios independe do estado futuro do modelo.
  - Separação planejado vs. executado: séries não executadas nunca entram nos registros consolidados nem na referência.
  - Referência Mais Recente: **único** ponto do aplicativo que a atualiza automaticamente, e apenas em transação atômica bem-sucedida e não retroativa.
- **Casos de borda e erros:**
  - Zero séries concluídas (`ERR-DOM-004`).
  - Séries pendentes (`ERR-DOM-005`).
  - Check-in retroativo (`ERR-DOM-006`): salva histórico/calendário mas não regride referência.
  - Duplo clique (`ERR-DOM-007`): operação idempotente.
  - Treino em dia marcado como descanso (`ERR-DOM-008`): preserva treino realizado.
  - Falha SQLite no meio da gravação (`ERR-INT-001`): rollback completo; nada parcial persiste.
  - Sessão avulsa (`sourceTemplateId = null`): conclui normalmente sem atualizar nenhum modelo.

## 4. Critérios de Aceitação

- `CA-M06-01` a `CA-M06-07` (em [ACCEPTANCE_CRITERIA.md](../ACCEPTANCE_CRITERIA.md)) e fluxo `FL-09` (em [USER_FLOWS.md](../USER_FLOWS.md)).

## 5. Testes

| Tipo                       | Escopo Planejado                                     | O que valida                                                                 | Critério / Regra                              |
| :------------------------- | :--------------------------------------------------- | :--------------------------------------------------------------------------- | :-------------------------------------------- |
| Domínio (unitário)         | Validação de check-in e regra temporal de referência | Mínimo de 1 série executada, check-in retroativo, sessão avulsa              | `RN-M06-01..04`, `ERR-DOM-004`, `ERR-DOM-006` |
| Serviço (integração)       | `CheckInService`                                     | Atomicidade completa, rollback em falha simulada, idempotência               | `RN-M06-05..06`, `ERR-INT-001`, `ERR-DOM-007` |
| Persistência / Integridade | Transação SQLite de Check-in                         | Sessão congelada, referência atualizada só no commit, histórico intacto      | `CA-M06-01`, `CA-M06-05..07`                  |
| Interface (RNTL)           | Fluxo de Check-in e modal de pendentes               | 3 escolhas de pendências, resumo final e botão desabilitado durante gravação | `CA-M06-03..04`                               |
