# ADR-0007: Versionamento Estrutural e Separação Física entre Prescrição e Referência

- **Status:** Aceito (refina o ADR-0004)
- **Data:** 2026-12-21

## Contexto

Se a última carga executada fosse gravada sobre as mesmas colunas de carga/repetições iniciais do modelo, a prescrição original configurada pelo usuário seria perdida permanentemente. Além disso, alterações silenciosas na estrutura de um modelo (ex.: adicionar uma série durante uma execução) quebrariam a previsibilidade e o vínculo das referências.

## Decisão

1. Armazenar a prescrição inicial em `workout_template_sets` (`initial_load`, `initial_reps`) com **ID estável** (`id`).
2. Armazenar os últimos resultados executados em uma **tabela fisicamente separada** `template_set_latest_references` (`1:1` com `workout_template_sets`), contendo `latest_load`, `latest_reps`, `execution_date`, `executed_at`, `source_session_id` e `source_session_set_id`.
3. Adicionar `structural_version` (`>= 1`) em `workout_templates`, incrementado **apenas** quando o usuário confirmar explicitamente uma alteração estrutural (quantidade ou ordem de exercícios/séries).
4. Séries extras adicionadas durante a execução de uma sessão nascem com `source_template_set_id = NULL` e **não** modificam automaticamente o modelo.

## Consequências

- **Positivas:** a prescrição original nunca é apagada pela evolução automática; referências mantêm rastreabilidade completa até a sessão/série de origem; mudanças estruturais exigem consentimento explícito.
- **Compromissos:** exige junção (`LEFT JOIN`) entre `workout_template_sets` e `template_set_latest_references` ao instanciar uma nova sessão baseada em modelo.
