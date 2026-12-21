# Spec 001 — Módulo 1: Exercícios

- **Status:** Implementada na Missão 007 (especificada na Missão 002)
- **Missão:** Missão 002
- **Requisitos Relacionados:** `RF-01`, `RF-14`, `REQ-EX-01`..`REQ-EX-09`, `RNF-01`..`RNF-08`
- **ADRs Relacionados:** `ADR-0001`, `ADR-0002`, `ADR-0003`, `ADR-0004`, `ADR-0005`

## 1. Especificação

- **Objetivo:** Permitir que o usuário gerencie seu catálogo pessoal e aberto de exercícios de musculação, com suporte a nome, grupo muscular, equipamento, modalidade de carga, unidade padrão, edição, arquivamento/reativação, pesquisa e seleção (inclusive cadastro inline) durante a montagem de treinos.
- **Escopo incluído:**
  - Cadastro livre de exercícios (não exigir apenas lista pré-cadastrada).
  - Definição de nome, grupo muscular (sugerido + livre), equipamento (sugerido + livre), modalidade de carga (`EXTERNAL_TOTAL`, `EXTERNAL_UNILATERAL`, `BODYWEIGHT`, `BODYWEIGHT_PLUS_LOAD`, `ASSISTED`) e unidade padrão (`kg` / `lb`).
  - Edição, arquivamento lógico, reativação e pesquisa/filtros locais.
  - Seleção durante montagem de modelos (`MOD-02`) e sessões (`MOD-04`/`MOD-05`), com criação inline.
- **Fora de escopo:**
  - Geração automática de treinos ou busca de exercícios em API externa.
  - Imagens/vídeos em nuvem ou banco de dados online obrigatório.
  - Exclusão física de exercícios com histórico vinculado.
- **Contratos conceituais por camada:**
  - `src/domain/`: entidade `Exercise` (`id`, `name`, `normalizedName`, `muscleGroup`, `equipment`, `loadMode`, `defaultUnit`, `status`, `createdAt`, `updatedAt`); validações puras de nome e duplicidade; contrato `ExerciseRepository` (`create`, `update`, `archive`, `unarchive`, `findById`, `search`).
  - `src/services/`: `ExerciseService` orquestrando criação, validação de unicidade ativa, edição, arquivamento, reativação e pesquisa.
  - `src/persistence/`: tabela `exercises` com índice único parcial conceitual para `normalized_name` onde `status = 'ACTIVE'`, índices de busca e implementação `SqliteExerciseRepository`.
  - `app/` e `src/ui/`: tela de catálogo com pesquisa/filtros, formulário de criação/edição e modal reutilizável de seleção + criação inline.

## 2. Requisitos

- Cobertura integral de `REQ-EX-01` a `REQ-EX-09` (ver [REQUIREMENTS.md](../REQUIREMENTS.md)).
- Requisitos não-funcionais: `RNF-01` (custo zero), `RNF-02` (100% offline), `RNF-03` (integridade), `RNF-04` (camadas e TS strict), `RNF-05` (mobile), `RNF-06` (privacidade), `RNF-07` (acessibilidade), `RNF-08` (performance local).

## 3. Regras de Negócio

- `RN-M01-01` a `RN-M01-07` (ver [BUSINESS_RULES.md](../BUSINESS_RULES.md)).
- **Invariantes verificadas:**
  - Imutabilidade do histórico: editar ou arquivar um exercício no catálogo **nunca** altera o nome/metadados congelados em sessões `COMPLETED`.
  - Isolamento de modelo vs. sessões antigas: modelos referenciam o exercício por ID, mas sessões preservam snapshot próprio.
  - Separação planejado vs. executado: cadastro de exercício é definição de catálogo, nunca registro executado.
  - Referência Mais Recente: não é alterada por edições cadastrais do exercício.
- **Casos de borda e erros:**
  - Nome vazio ou `< 2` chars (`ERR-VAL-002`).
  - Duplicidade ativa ignorando caixa/acentos (`ERR-DOM-001`).
  - Conflito ao desarquivar (`ERR-DOM-002`).
  - Catálogo vazio: deve permitir criar o primeiro exercício sem travar montagem de modelos.
  - Cancelar criação inline: não cria registro fantasma e preserva formulário de origem.

## 4. Critérios de Aceitação

- `CA-M01-01` a `CA-M01-08` (detalhados em [ACCEPTANCE_CRITERIA.md](../ACCEPTANCE_CRITERIA.md)) e fluxos `FL-01` e `FL-03` (em [USER_FLOWS.md](../USER_FLOWS.md)).
  - Destaque: **Dado** um exercício vinculado a histórico, **Quando** é editado ou arquivado, **Então** sessões antigas preservam integralmente o snapshot original.

## 5. Testes

| Tipo                       | Escopo Planejado                       | O que valida                                                       | Critério / Regra                    |
| :------------------------- | :------------------------------------- | :----------------------------------------------------------------- | :---------------------------------- |
| Domínio (unitário)         | `Exercise` / normalização e validações | Nome vazio, acentos/caixa, modalidades de carga e unidade          | `RN-M01-01..04`, `ERR-VAL-002`      |
| Serviço (integração)       | `ExerciseService`                      | Criação, edição, duplicidade ativa, conflito ao reativar           | `RN-M01-05..07`, `ERR-DOM-001..002` |
| Persistência / Integridade | `SqliteExerciseRepository`             | Pesquisa sem acento, arquivamento lógico sem quebra de histórico   | `CA-M01-03..05`                     |
| Interface (RNTL)           | Telas de Exercícios e Seletor Inline   | Fluxo de cadastro, filtros e cadastro inline sem perder formulário | `CA-M01-01`, `CA-M01-06`            |
