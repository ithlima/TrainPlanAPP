# Spec 008 — Módulo 8: Análise de Desempenho

- **Status:** Implementada (Missão 010 — `src/domain/analytics/`, `PerformanceAnalysisService`, `src/features/analytics/`, `src/app/analytics/` e migração `0002_exercise_progression_settings`)
- **Missão:** Missão 002 (especificação) · Missão 010 (implementação)
- **Requisitos Relacionados:** `RF-15`, `RF-16`, `REQ-ANA-01`..`REQ-ANA-07`, `RNF-01`..`RNF-08`
- **ADRs Relacionados:** `ADR-0001`, `ADR-0002`, `ADR-0003`, `ADR-0004`, `ADR-0005`
- **Especificação do algoritmo de progressão:** [PERFORMANCE_ANALYSIS.md](../PERFORMANCE_ANALYSIS.md)

## 1. Especificação

- **Objetivo:** Entregar análises determinísticas e gráficos vetoriais 100% locais e offline (`react-native-svg`) para acompanhar **evolução por exercício**, **evolução de cargas**, **repetições**, **volume**, **comparação entre sessões** e **estimativa de progressão**.
- **Escopo incluído:**
  - Filtro por exercício e janela temporal (`30d`, `90d`, `6m`, `1a`, `Tudo`).
  - Gráficos vetoriais (`react-native-svg`): evolução de carga (máxima/média), evolução de repetições e evolução de volume (com destaque em repetições totais quando `modalidade = BODYWEIGHT` e `carga = 0`).
  - Comparação entre duas sessões concluídas (padrão: última vs. penúltima, com seleção manual) com deltas absolutos e percentuais.
  - Estimativa determinística de progressão: PRs (carga máxima, volume da sessão, reps na maior carga), tendência recente (`Em alta` / `Estável` / `Em queda`) e 1RM estimado via fórmula de Epley (`carga × (1 + reps / 30)` para `carga > 0` e `1 <= reps <= 12`).
- **Fora de escopo:**
  - IA paga, APIs comerciais ou recomendações automáticas de ficha.
  - Incluir valores planejados de modelos ou sessões `IN_PROGRESS` nas análises.
- **Contratos conceituais por camada:**
  - `src/domain/`: funções matemáticas puras (`calculateExerciseTimeSeries`, `calculateSessionComparison`, `calculatePersonalRecords`, `estimateEpley1RM`, `classifyTrend`) — zero dependências externas.
  - `src/services/`: `AnalyticsService` consultando exclusivamente sessões `COMPLETED` por exercício/período e entregando estruturas prontas para renderização SVG.
  - `src/persistence/`: consultas somente leitura indexadas por `exercise_id` e `session_date` (filtrando `status = 'COMPLETED'`).
  - `app/` e `src/ui/`: tela de análise com seletor de exercício/período, componentes SVG declarativos (`react-native-svg`), painel de comparação entre sessões, cartões de PRs/tendência e estados vazios explicativos.

## 2. Requisitos

- Cobertura integral de `REQ-ANA-01` a `REQ-ANA-07` (ver [REQUIREMENTS.md](../REQUIREMENTS.md)).

## 3. Regras de Negócio

- `RN-M08-01` a `RN-M08-05` (ver [BUSINESS_RULES.md](../BUSINESS_RULES.md)).
- **Invariantes verificadas:**
  - Imutabilidade do histórico: análise é estritamente somente leitura sobre dados históricos.
  - Isolamento de modelo vs. sessões antigas: séries analisadas vêm dos snapshots concluídos.
  - Separação planejado vs. executado: zero dados planejados ou `IN_PROGRESS` entram nos cálculos.
  - Referência Mais Recente: não é alterada nem usada como substituto de histórico completo.
- **Casos de borda e erros:**
  - `0` ou `1` sessão concluída (`ERR-DOM-009`): estado vazio/informativo sem inventar gráfico ou tendência.
  - Divisão por zero em delta percentual (quando valor anterior é `0`): exibir `"N/D"`.
  - `reps > 12`: exibir `"1RM não aplicável (>12 reps)"`.
  - Exercício `BODYWEIGHT` com carga `0`: priorizar volume em repetições.
  - Unidades mistas `kg` e `lb` (`ERR-DOM-010`): não somar diretamente; exigir seleção ou conversão explícita.

## 4. Critérios de Aceitação

- `CA-M08-01` a `CA-M08-06` (em [ACCEPTANCE_CRITERIA.md](../ACCEPTANCE_CRITERIA.md)) e fluxo `FL-12` (em [USER_FLOWS.md](../USER_FLOWS.md)).

## 5. Testes

| Tipo                       | Escopo Planejado               | O que valida                                                                              | Critério / Regra                        |
| :------------------------- | :----------------------------- | :---------------------------------------------------------------------------------------- | :-------------------------------------- |
| Domínio (unitário)         | Funções puras de análise       | Volume, deltas, divisão por zero, Epley (`1..12` vs `>12`), tendência, PRs, peso corporal | `RN-M08-01..05`, `ERR-DOM-009`          |
| Serviço (integração)       | `AnalyticsService`             | Exclusão de `IN_PROGRESS`, filtro de período, detecção de unidades mistas                 | `CA-M08-01`, `CA-M08-05`, `ERR-DOM-010` |
| Persistência / Integridade | Queries analíticas             | Ordenação cronológica correta e uso exclusivo de `COMPLETED`                              | `RN-GLB-03`                             |
| Interface (RNTL)           | Tela de Análise e Gráficos SVG | Renderização com 0, 1 e N sessões, troca de comparação entre sessões                      | `CA-M08-01..04`, `CA-M08-06`            |
