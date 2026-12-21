# ADR-0005: Governança via SDD, Harness Engineering e Missões

- **Status:** Aceito
- **Data:** 2026-12-21

## Contexto

Para construir o AcadMarjor de forma incremental com participação intensa de agentes de IA e sem retrabalho arquitetural, é necessário evitar implementações ad-hoc, perda de contexto entre sessões e regressões silenciosas de integridade.

## Decisão

Estabelecer três pilares de governança obrigatórios:

1. **Spec-Driven Development (SDD):** toda funcionalidade precisa ter especificação em `docs/specs/` contendo Especificação, Requisitos, Regras de Negócio, Critérios de Aceitação e Testes antes de qualquer código de produção.
2. **Harness Engineering:** toda implementação deve passar por seis portões verificáveis:
   - Formatação
   - Lint (incluindo respeito às fronteiras de camadas)
   - Tipagem (`tsc --noEmit` strict)
   - Testes automatizados (Jest + RNTL)
   - Integridade de dados (migrations, foreign keys, imutabilidade, snapshots, planejado vs. executado, atomicidade)
   - Compatibilidade mobile (Expo SDK 58, Android/iOS, offline)
3. **Execução Incremental por Missões:** cada missão tem escopo explícito e fechado; agentes são obrigados a ler o contexto persistente (`AGENTS.md`, `PROJECT_STATUS.md`, `docs/APP_CONTEXT.md`, `docs/PRODUCT_SPEC.md`, `docs/decisions/`) antes de agir e atualizar `PROJECT_STATUS.md` e `CHANGELOG.md` ao finalizar.

## Consequências

- **Positivas:** rastreabilidade ponta a ponta (requisito -> spec -> código -> teste -> commit), continuidade segura entre sessões e prevenção de desvio de escopo.
- **Compromissos:** exige disciplina documental prévia antes de codificar cada missão, o que reduz erros e acelera as etapas subsequentes.
