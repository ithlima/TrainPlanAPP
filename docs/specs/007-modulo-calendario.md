# Spec 007 — Módulo 7: Calendário

- **Status:** Implementada na Missão 009 (especificada na Missão 002)
- **Missão:** Missão 002
- **Requisitos Relacionados:** `RF-14`, `RF-17`, `REQ-CAL-01`..`REQ-CAL-07`, `RNF-01`..`RNF-08`
- **ADRs Relacionados:** `ADR-0001`, `ADR-0002`, `ADR-0003`, `ADR-0004`, `ADR-0005`

## 1. Especificação

- **Objetivo:** Fornecer a experiência de calendário e consistência inspirada no GymRats, com **calendário mensal**, **calendário semanal**, **treinos programados**, **treinos realizados**, **dias de descanso** e acesso direto ao **histórico completo por data**.
- **Escopo incluído:**
  - Visão **mensal** e visão **semanal** alternáveis, com navegação entre períodos e atalho `"Hoje"`.
  - Programação de modelos `ACTIVE` em data única ou recorrência semanal (sem criar check-in automático).
  - Visualização automática de treinos realizados (`COMPLETED`), suportando múltiplos treinos no mesmo dia.
  - Marcação e desmarcação de **dias de descanso** (com observação opcional).
  - Painel de detalhe da data com acesso somente leitura ao histórico completo de cada sessão concluída e ações rápidas para programar ou iniciar treino.
  - Resumo local do período (treinos realizados, dias de descanso, programações cumpridas).
- **Fora de escopo:**
  - Sincronização com Google Calendar / Apple Calendar ou notificações em nuvem obrigatórias.
  - Alteração de sessões concluídas ao modificar recorrências ou programações.
- **Contratos conceituais por camada:**
  - `src/domain/`: tipo `CalendarDayKey` (`YYYY-MM-DD`), entidades `ScheduledWorkout` (data única ou regra semanal `dayOfWeek`, `startDate`, `endDate`), `RestDay` (`date`, `note`), projeção `CalendarDaySummary` (`planned[]`, `completed[]`, `isRestDay`, `statusBadge`).
  - `src/services/`: `CalendarService` agregando agendamentos, recorrências expandidas em memória, check-ins `COMPLETED` e dias de descanso para o mês/semana/data solicitados.
  - `src/persistence/`: tabelas `scheduled_workouts` e `rest_days` + consultas indexadas por `session_date` em `workout_sessions` (somente `status = 'COMPLETED'`).
  - `app/` e `src/ui/`: alternador `Mensal | Semanal`, grade acessível com indicadores visuais distintos (`Programado`, `Realizado`, `Descanso`, `Misto`), painel de dia e tela de detalhe histórico somente leitura.

## 2. Requisitos

- Cobertura integral de `REQ-CAL-01` a `REQ-CAL-07` (ver [REQUIREMENTS.md](../REQUIREMENTS.md)).

## 3. Regras de Negócio

- `RN-M07-01` a `RN-M07-07` (ver [BUSINESS_RULES.md](../BUSINESS_RULES.md)).
- **Invariantes verificadas:**
  - Imutabilidade do histórico: editar/remover programações ou dias de descanso nunca apaga check-ins realizados.
  - Isolamento de modelo vs. sessões antigas: histórico aberto pela data exibe snapshot imutável da sessão.
  - Separação planejado vs. executado: treinos programados **nunca** somam na contagem de treinos realizados.
  - Referência Mais Recente: calendário apenas lê histórico; nunca altera referências.
- **Casos de borda e erros:**
  - Virada de mês/ano e ano bissexto (29/02) e fuso horário civil local (sem deslocar dia por UTC).
  - Múltiplos check-ins na mesma data.
  - Check-in realizado em dia marcado como descanso (`ERR-DOM-008`): exibe ambos os estados preservando o treino.
  - Data vazia sem registros: exibe estado limpo com ações rápidas.

## 4. Critérios de Aceitação

- `CA-M07-01` a `CA-M07-06` (em [ACCEPTANCE_CRITERIA.md](../ACCEPTANCE_CRITERIA.md)) e fluxos `FL-10` e `FL-11` (em [USER_FLOWS.md](../USER_FLOWS.md)).

## 5. Testes

| Tipo                       | Escopo Planejado                                | O que valida                                                                | Critério / Regra                      |
| :------------------------- | :---------------------------------------------- | :-------------------------------------------------------------------------- | :------------------------------------ |
| Domínio (unitário)         | Expansão de recorrência e datas civis           | `YYYY-MM-DD`, semana seg–dom, ano bissexto, sobreposição descanso+realizado | `RN-M07-01..06`                       |
| Serviço (integração)       | `CalendarService`                               | Separação programado vs realizado, múltiplos treinos/dia, resumo do período | `CA-M07-01..05`                       |
| Persistência / Integridade | Repositórios de calendário + leitura de sessões | Exclusão de recorrência futura preserva check-ins passados                  | `RN-M07-06..07`                       |
| Interface (RNTL)           | Telas Mensal, Semanal e Detalhe do Dia          | Alternância de visão, programação de modelo, abertura de histórico por data | `CA-M07-01`, `CA-M07-04`, `CA-M07-06` |
