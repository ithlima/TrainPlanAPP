# PROJECT_STATUS — AcadMarjor

> **Última atualização:** 2026-12-21
> **Missão concluída:** Missão 002 (Especificação Funcional Completa — Módulos 1 a 9)
> **Estado atual:** Pronto — **aguardando a Missão 003**

---

## Resumo Executivo

A especificação funcional completa do **AcadMarjor** foi concluída na **Missão 002** cobrindo integralmente os **9 módulos obrigatórios** (Exercícios, Criação de Modelos, Modelos Salvos, Registro de Treinos, Execução, Check-in, Calendário, Análise e Backup), com fluxos detalhados, critérios **Given/When/Then**, casos extremos, comportamentos de erro, rastreabilidade bidirecional e 9 specs SDD individuais. Nenhum código de aplicação, tela ou banco de dados foi implementado.

---

## Entregáveis da Missão 002

| Entregável | Arquivo | Status |
| :--- | :--- | :--- |
| Requisitos funcionais e não-funcionais | [docs/REQUIREMENTS.md](./docs/REQUIREMENTS.md) | Concluído (`68 REQ` + `8 RNF`) |
| Regras de negócio, casos extremos e erros | [docs/BUSINESS_RULES.md](./docs/BUSINESS_RULES.md) | Concluído (`RN-GLB`, `RN-M01..09`, `25 ERR`) |
| Histórias de usuário | [docs/USER_STORIES.md](./docs/USER_STORIES.md) | Concluído (`35 US`) |
| Fluxos de usuário com Given/When/Then | [docs/USER_FLOWS.md](./docs/USER_FLOWS.md) | Concluído (`14 FL`) |
| Catálogo mestre de critérios de aceitação | [docs/ACCEPTANCE_CRITERIA.md](./docs/ACCEPTANCE_CRITERIA.md) | Concluído (`59 CA`) |
| Matriz de rastreabilidade | [docs/TRACEABILITY_MATRIX.md](./docs/TRACEABILITY_MATRIX.md) | Concluído (100% coberto) |
| Specs SDD individuais (Módulos 1 a 9) | [docs/specs/README.md](./docs/specs/README.md) (`001`–`009`) | Concluído (`9/9`) |
| Atualização de contexto e governança | [docs/APP_CONTEXT.md](./docs/APP_CONTEXT.md), [AGENTS.md](./AGENTS.md), [README.md](./README.md), [CHANGELOG.md](./CHANGELOG.md) | Concluído |

---

## Entregáveis da Missão 001 (Preservados)

| Entregável | Arquivo | Status |
| :--- | :--- | :--- |
| Contrato para agentes | [AGENTS.md](./AGENTS.md) | Concluído |
| Apresentação do projeto | [README.md](./README.md) | Concluído |
| Histórico de mudanças | [CHANGELOG.md](./CHANGELOG.md) | Concluído |
| Painel de status | [PROJECT_STATUS.md](./PROJECT_STATUS.md) | Concluído |
| Contexto funcional e técnico | [docs/APP_CONTEXT.md](./docs/APP_CONTEXT.md) | Concluído |
| Especificação mestre de produto | [docs/PRODUCT_SPEC.md](./docs/PRODUCT_SPEC.md) | Concluído |
| Estrutura de specs SDD | [docs/specs/README.md](./docs/specs/README.md) | Concluído |
| Índice de ADRs + ADRs 0001–0005 | [docs/decisions/README.md](./docs/decisions/README.md) | Concluído |
| Regras dos agentes (4 arquivos) | [.agents/rules/](./.agents/rules/) | Concluído |
| Skill SDD | [.agents/skills/sdd/SKILL.md](./.agents/skills/sdd/SKILL.md) | Concluído |
| Skill Harness | [.agents/skills/harness/SKILL.md](./.agents/skills/harness/SKILL.md) | Concluído |
| Skill Expo Mobile | [.agents/skills/expo-mobile/SKILL.md](./.agents/skills/expo-mobile/SKILL.md) | Concluído |
| Controle de versão | `.gitignore` + repositório Git (`main`) | Concluído |

---

## Decisões Técnicas Ativas

- **ADR-0001:** Custo Zero e Operação 100% Offline-First.
- **ADR-0002:** React Native (`0.88`), TypeScript `strict`, Expo SDK 58 estável (`expo@^58.0.0`, React `19.3.0`, Node `>=22.13.x`), Expo Router, `expo-sqlite`, `react-native-svg`, Jest e React Native Testing Library.
- **ADR-0003:** Arquitetura em 4 camadas (`UI` → `Serviços` → `Domínio` ← `Persistência`) com acesso ao SQLite exclusivo por Repositórios.
- **ADR-0004:** Imutabilidade do Histórico, isolamento via snapshot (edições de modelos não alteram sessões antigas), separação estrita planejado vs. executado e atualização atômica da Referência Mais Recente apenas no Check-in.
- **ADR-0005:** Governança obrigatória via SDD, Harness Engineering (6 portões) e execução incremental por missões.

---

## Conformidade com Restrições da Missão 002

- [x] Documentos obrigatórios lidos integralmente antes da especificação (`AGENTS.md`, `APP_CONTEXT.md`, `PRODUCT_SPEC.md`, `PROJECT_STATUS.md`).
- [x] Todos os 9 módulos especificados com requisitos, regras de negócio, user stories, fluxos, critérios Given/When/Then, casos extremos/erros e rastreabilidade.
- [x] `docs/APP_CONTEXT.md` e `PROJECT_STATUS.md` atualizados.
- [x] Nenhum código implementado, nenhuma tela criada e nenhum banco SQLite criado.

---

## Próximo Passo

Aguardando instruções da **Missão 003** (ex.: inicialização técnica do projeto Expo SDK 58 com TypeScript strict, configuração do Harness automatizado e arquitetura em camadas).
