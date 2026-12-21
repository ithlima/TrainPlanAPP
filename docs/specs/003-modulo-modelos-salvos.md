# Spec 003 — Módulo 3: Modelos Salvos

- **Status:** Implementada na Missão 007 (especificada na Missão 002)
- **Missão:** Missão 002
- **Requisitos Relacionados:** `RF-02`, `RF-08`, `RF-09`, `RF-13`, `RF-14`, `REQ-MS-01`..`REQ-MS-08`, `RNF-01`..`RNF-08`
- **ADRs Relacionados:** `ADR-0001`, `ADR-0002`, `ADR-0003`, `ADR-0004`, `ADR-0005`

## 1. Especificação

- **Objetivo:** Disponibilizar a biblioteca de modelos de treino salvos pelo usuário (exemplos de organização: `Treino 1 — Quadríceps`, `Treino 2 — Costas`, `Treino 3 — Peito e Tríceps`), permitindo consultar, pesquisar, editar, duplicar, arquivar, reutilizar e visualizar os últimos resultados executados.
- **Escopo incluído:**
  - Segmentação clara entre `Ativos`, `Rascunhos` e `Arquivados`.
  - Pesquisa local por título do modelo ou por nome de exercício contido nele.
  - Ações: `Consultar`, `Editar`, `Duplicar`, `Arquivar`/`Desarquivar`, `Reutilizar (Iniciar treino)` e `Descartar rascunho`.
  - Exibição transparente da `Referência Mais Recente` (últimos resultados executados + data do último check-in) ao lado — nunca misturada — dos valores planejados.
- **Fora de escopo:**
  - Compartilhamento em nuvem ou biblioteca comunitária online.
  - Alteração retroativa de histórico ao editar/arquivar um modelo.
- **Contratos conceituais por camada:**
  - `src/domain/`: projeção `TemplateSummary`, `TemplateLatestReference` (somente leitura) e regra de duplicação limpa (novos UUIDs, sem histórico nem referência).
  - `src/services/`: `TemplateLibraryService` (listar, pesquisar, duplicar, arquivar/desarquivar, consultar detalhe + últimos resultados, descartar rascunho).
  - `src/persistence/`: consultas indexadas em `workout_templates` + leitura de `template_latest_references` e `SqliteTemplateReferenceRepository`.
  - `app/` e `src/ui/`: tela de biblioteca com abas/filtros, busca, card com contagem de exercícios/séries/último check-in e tela de detalhe separando `Planejado` vs. `Último Executado`.

## 2. Requisitos

- Cobertura integral de `REQ-MS-01` a `REQ-MS-08` (ver [REQUIREMENTS.md](../REQUIREMENTS.md)).

## 3. Regras de Negócio

- `RN-M03-01` a `RN-M03-05` (ver [BUSINESS_RULES.md](../BUSINESS_RULES.md)).
- **Invariantes verificadas:**
  - Imutabilidade do histórico: nenhuma operação da biblioteca altera sessões `COMPLETED`.
  - Isolamento de modelo vs. sessões antigas: editar ou arquivar um modelo mantém sessões antigas intactas.
  - Separação planejado vs. executado: card/detalhe exibe rótulos inequívocos para `Planejado` e `Último Executado`.
  - Referência Mais Recente: somente leitura na biblioteca; duplicar modelo não copia a referência.
- **Casos de borda e erros:**
  - Modelo sem execuções: exibe `"Sem execuções registradas"`.
  - Modelo arquivado com recorrências futuras no calendário: encerra ocorrências futuras preservando passadas.
  - Pesquisa sem resultados: exibe estado vazio claro com opção de limpar filtro ou criar novo treino.

## 4. Critérios de Aceitação

- `CA-M03-01` a `CA-M03-06` (em [ACCEPTANCE_CRITERIA.md](../ACCEPTANCE_CRITERIA.md)) e fluxo `FL-05` (em [USER_FLOWS.md](../USER_FLOWS.md)).

## 5. Testes

| Tipo                       | Escopo Planejado                     | O que valida                                                    | Critério / Regra                      |
| :------------------------- | :----------------------------------- | :-------------------------------------------------------------- | :------------------------------------ |
| Domínio (unitário)         | Duplicação e classificação de status | Novos UUIDs, sufixo `(cópia)`, zero herança de referência       | `RN-M03-01..03`                       |
| Serviço (integração)       | `TemplateLibraryService`             | Edição isolada do histórico, arquivamento, filtro por exercício | `CA-M03-01..05`                       |
| Persistência / Integridade | Repositórios de modelo e referência  | Leitura consistente de `Planejado` vs `Último Executado`        | `RN-GLB-02..03`                       |
| Interface (RNTL)           | Biblioteca e Detalhe de Modelo       | Pesquisa, exibição de últimos resultados e ações de card        | `CA-M03-01`, `CA-M03-02`, `CA-M03-06` |
