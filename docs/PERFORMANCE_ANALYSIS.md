# PERFORMANCE_ANALYSIS.md — Análise de Desempenho e Progressão (`MOD-08`)

> Especificação viva do algoritmo local, determinístico e 100% offline implementado na **Missão 010**.

## 1. Princípios e Restrições

- **100% Offline e Custo Zero (`ADR-0001`):** nenhum serviço externo, IA paga ou servidor.
- **Exclusivamente Dados Reais Executados:** somente sessões com `status = 'COMPLETED'` e séries com `completionStatus = 'COMPLETED'`, `executedLoad !== null` e `executedReps !== null` entram em gráficos, recordes pessoais (PRs), comparações e sugestões.
  - Metas planejadas (`initialLoad`, `initialReps`, `plannedLoad`, `plannedReps`) nunca são tratadas como execução.
  - Sessões `IN_PROGRESS` e `INTERRUPTED` são sempre excluídas.
- **Não-Intervenção Automática:** o motor apenas apresenta **estimativas explicáveis**. Nunca altera cargas, séries ou fichas sem ação explícita do usuário.
- **Não-Promessa:** toda recomendação exibe aviso de que é baseada apenas no histórico registrado e não constitui garantia de desempenho futuro.

## 2. Comparabilidade

1. **Isolamento por Exercício:** exercícios distintos nunca são misturados.
2. **Integração Global vs. Referência por Modelo:** sessões de diferentes modelos e treinos livres que contenham o mesmo `exerciseId` integram o histórico global do exercício. As referências de preenchimento automático (`template_set_latest_references`) permanecem independentes por modelo.
3. **Unidades (`kg` / `lb`):**
   - Nunca soma ou compara `kg` e `lb` diretamente.
   - Modo `CONVERT_TO_DEFAULT` (padrão): converte explicitamente com `1 lb = 0,45359237 kg` e informa a conversão nas justificativas.
   - Modo `FILTER_DEFAULT_ONLY`: exclui sessões/séries em unidade diferente da unidade de referência.
   - Modos `KG` / `LB`: normaliza toda a visualização para a unidade selecionada.

## 3. Métricas e Recordes Pessoais (PRs)

- **Volume por série:** `cargaExecutada × repetiçõesExecutadas`
- **Volume total da sessão:** soma do volume das séries `COMPLETED` na unidade normalizada.
- **Melhor carga registrada:** maior `executedLoad` em série `COMPLETED` (desempate por maior número de repetições).
- **Melhor volume de sessão:** maior volume total em uma única sessão concluída.
- **1RM estimado (Epley):**
  - Para `load > 0` e `reps === 1`: `1RM = load`
  - Para `load > 0` e `2 <= reps <= 12`: `1RM = load × (1 + reps / 30)`
  - Para `reps > 12`: `Não aplicável (>12 reps)`
  - Para `load === 0`: `Não aplicável (carga zero)`

## 4. Gráficos (`react-native-svg`)

Alimentados exclusivamente por funções puras em `src/domain/analytics/metrics.ts`:

1. **Evolução da carga:** maior carga executada por sessão + linha tracejada de recorde acumulado.
2. **Evolução das repetições:** total de repetições executadas por sessão.
3. **Volume total por sessão:** gráfico de barras SVG.

Filtros de período inclusivos (baseados em datas civis `YYYY-MM-DD`): `30d`, `90d`, `180d` e `ALL`.

## 5. Algoritmo Determinístico de Progressão

Configuração persistida por exercício na tabela `exercise_progression_settings` (migração `0002`):

- `targetRepsMin`: inteiro `[1..999]` (padrão: `8`)
- `targetRepsMax`: inteiro `[targetRepsMin..999]` (padrão: `12`)
- `weightIncrement`: real `(0..100]` (padrão: `2.5 kg` ou `5 lb`)
- `loadUnit`: `'kg' | 'lb'`
- `dismissedSuggestionSignature`: assinatura determinística da última sugestão ignorada pelo usuário.

### Estados de Saída

| Estado              | Rótulo UI             | Critério                                                                                                                                                           |
| ------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `INSUFFICIENT_DATA` | `Dados insuficientes` | Menos de 3 sessões concluídas comparáveis.                                                                                                                         |
| `INCREASE`          | `Aumentar`            | As 2 sessões comparáveis consecutivas mais recentes atingiram `>= targetRepsMax` em **todas** as séries válidas, mantendo ou aumentando a carga.                   |
| `REEVALUATE`        | `Reavaliar`           | Dificuldade recorrente em atingir `targetRepsMin` (≥ 2 das últimas 3 sessões, ou 2 consecutivas, com média abaixo do mínimo ou ≥ 50% das séries abaixo do mínimo). |
| `MAINTAIN`          | `Manter`              | Desempenho consistente sem cumprir ainda aumento nem indicar dificuldade recorrente.                                                                               |

### Porcentagem Estimada

```text
percentual = (incrementoSugerido / cargaAtual) × 100
```

- Se `cargaAtual === 0` (ex.: exercício de peso corporal), `estimatedPercentage` é `null` (exibido como `N/D`), evitando `Infinity`/`NaN` ou porcentagens enganosas.

### Nível de Confiança

- `HIGH` (`Alta`): ≥ 6 sessões comparáveis, sem conversão mista de unidades e número de séries consistente nas 3 sessões recentes.
- `MEDIUM` (`Média`): ≥ 4 sessões comparáveis com consistência parcial.
- `LOW` (`Baixa`): < 4 sessões comparáveis (incluindo `INSUFFICIENT_DATA`).

### Ignorar Sugestão

Cada sugestão gera uma `suggestionSignature` determinística combinando `exerciseId`, `status`, última sessão, carga atual, carga sugerida, faixa alvo, incremento e unidade. Se o histórico (incluindo retificação de sessão antiga) ou a configuração mudar, a assinatura muda e a nova recomendação volta a aparecer automaticamente.

## 6. Implementação

- **Migração:** `src/database/migrations/0002_exercise_progression_settings.ts`
- **Domínio puro:** `src/domain/analytics/` (`types.ts`, `units.ts`, `metrics.ts`, `progression.ts`)
- **Repositório:** `src/repositories/SqliteExerciseProgressionSettingsRepository.ts`
- **Serviço:** `src/services/analytics/PerformanceAnalysisService.ts`
- **UI & Gráficos SVG:** `src/features/analytics/` e `src/app/analytics/`
