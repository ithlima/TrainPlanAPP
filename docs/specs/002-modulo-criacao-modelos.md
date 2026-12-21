# Spec 002 — Módulo 2: Criação de Modelos

- **Status:** Implementada na Missão 007 (especificada na Missão 002)
- **Missão:** Missão 002
- **Requisitos Relacionados:** `RF-02`..`RF-08`, `REQ-CM-01`..`REQ-CM-12`, `RNF-01`..`RNF-08`
- **ADRs Relacionados:** `ADR-0001`, `ADR-0002`, `ADR-0003`, `ADR-0004`, `ADR-0005`

## 1. Especificação

- **Objetivo:** Permitir que o usuário monte modelos reutilizáveis de treino por meio de formulário estruturado em 12 passos, com exercícios e séries totalmente configuráveis, preservando ordem e permitindo rascunho seguro antes da validação final.
- **Fluxo obrigatório de 12 passos:**
  1. Selecionar **"Criar treino"**.
  2. Exibir campo **"Título do treino"**.
  3. Informar nome (ex.: `Treino 1 — Quadríceps`).
  4. Exibir abaixo a ação **"Adicionar exercícios"**.
  5. Selecionar exercícios cadastrados ou cadastrar novos inline (`MOD-01`).
  6. Exibir cada exercício em lista numerada e ordenável.
  7. Tocar em um exercício para abrir seus detalhes.
  8. Exibir a configuração das **séries** dentro do exercício.
  9. Informar para cada série: **número da série**, **quantidade de repetições** e **carga** (com unidade identificável).
  10. Adicionar, remover e reordenar séries livremente.
  11. Voltar à lista e configurar os demais exercícios.
  12. Tocar em **"Salvar treino"** (validando e persistindo como ficha reutilizável `ACTIVE`).
- **Exemplo canônico:**
  - **`Treino 1 — Quadríceps`**
    - Exercício 1 — `Búlgaro`: Série 1 `12 reps / 10 kg`, Série 2 `12 reps / 10 kg`, Série 3 `10 reps / 10 kg`
    - Exercício 2 — `Elevação pélvica`: Série 1 `12 reps / 40 kg`, Série 2 `10 reps / 40 kg`, Série 3 `10 reps / 40 kg`
    - Exercício 3 — `Cadeira extensora`: Série 1 `15 reps / 25 kg`, Série 2 `12 reps / 25 kg`, Série 3 `12 reps / 25 kg`
- **Fora de escopo:**
  - Geração automática de treinos, sugestão automática de exercícios ou cálculo de treino por IA.
  - Misturar valores planejados com registros históricos executados.
- **Contratos conceituais por camada:**
  - `src/domain/`: entidades `WorkoutTemplate` (`id`, `title`, `status: DRAFT|ACTIVE|ARCHIVED`, `exercises[]`, timestamps), `TemplateExercise` (`id`, `exerciseId`, `position`, `sets[]`), `TemplateSet` (`id`, `setNumber`, `plannedReps`, `plannedLoad`, `loadUnit`); validadores puros de publicação (`ACTIVE`) vs. rascunho (`DRAFT`); contrato `WorkoutTemplateRepository`.
  - `src/services/`: `TemplateBuilderService` orquestrando validação completa, renumeração contínua de exercícios e séries, salvamento de rascunho e gravação transacional do modelo ativo.
  - `src/persistence/`: tabelas `workout_templates`, `template_exercises`, `template_sets` com foreign keys ativas e transação única ao salvar o formulário completo.
  - `app/` e `src/ui/`: formulário principal (`Criar treino`), lista ordenável numerada, tela/painel de configuração de séries por exercício, feedback de erros campo a campo e ação `"Salvar rascunho"` / `"Salvar treino"`.

## 2. Requisitos

- Cobertura integral de `REQ-CM-01` a `REQ-CM-12` (ver [REQUIREMENTS.md](../REQUIREMENTS.md)).
- Atende às regras do formulário: título obrigatório, `>= 1` exercício, `>= 1` série por exercício, repetições inteiras positivas, cargas decimais não negativas, unidade identificável, quantidades distintas permitidas, ordem preservada, rascunho sem perda de dados e validação pré-salvamento.

## 3. Regras de Negócio

- `RN-M02-01` a `RN-M02-09` (ver [BUSINESS_RULES.md](../BUSINESS_RULES.md)).
- **Invariantes verificadas:**
  - Imutabilidade do histórico: salvar ou editar um modelo não toca em tabelas de histórico/sessão.
  - Isolamento de modelo vs. sessões antigas: cada modelo representa apenas intenção futura.
  - Separação planejado vs. executado: todos os campos numéricos do modelo são explicitamente `plannedReps` e `plannedLoad`.
  - Referência Mais Recente: criar um novo modelo nasce sem referência executada.
- **Casos de borda e erros:**
  - Título vazio (`ERR-VAL-001`), ausência de exercícios ou exercício com 0 séries (`ERR-VAL-005`).
  - Repetições `0`, negativas ou decimais (`ERR-VAL-003`).
  - Carga negativa ou texto inválido (`ERR-VAL-004`).
  - Separador decimal `,` vs. `.` (ambos aceitos e normalizados).
  - Exercício repetido intencionalmente em duas posições (permitido por `templateExerciseId` único).
  - Falha SQLite ao salvar (`ERR-INT-001`): rollback integral e preservação dos dados no formulário.

## 4. Critérios de Aceitação

- `CA-M02-01` a `CA-M02-08` (em [ACCEPTANCE_CRITERIA.md](../ACCEPTANCE_CRITERIA.md)) e fluxos `FL-02`, `FL-03` e `FL-04` (em [USER_FLOWS.md](../USER_FLOWS.md)).

## 5. Testes

| Tipo                       | Escopo Planejado                         | O que valida                                                                          | Critério / Regra                    |
| :------------------------- | :--------------------------------------- | :------------------------------------------------------------------------------------ | :---------------------------------- |
| Domínio (unitário)         | Validadores de `WorkoutTemplate`         | Título, mínimo de exercícios/séries, reps inteiras, cargas decimais/zero, renumeração | `RN-M02-01..07`, `ERR-VAL-001..005` |
| Serviço (integração)       | `TemplateBuilderService`                 | Salvar exemplo canônico `Treino 1 — Quadríceps`, salvar `DRAFT` e promover a `ACTIVE` | `CA-M02-01`, `CA-M02-04`            |
| Persistência / Integridade | `SqliteWorkoutTemplateRepository`        | Transação atômica, ordem persistida de exercícios/séries e rollback em falha          | `RN-GLB-06`, `ERR-INT-001`          |
| Interface (RNTL)           | Formulário de 12 passos e tela de séries | Navegação lista <-> detalhe do exercício, reordenação, validação sem perda de dados   | `CA-M02-02..08`                     |
