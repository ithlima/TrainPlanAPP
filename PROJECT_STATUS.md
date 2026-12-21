# PROJECT_STATUS — AcadMarjor

> **Última atualização:** 2026-12-21
> **Missão concluída:** Missão 003 (Arquitetura Modular e Modelo de Dados Completo)
> **Estado atual:** Pronto — **aguardando a Missão 004**

---

## Resumo Executivo

A arquitetura modular orientada a funcionalidades e o modelo de dados SQLite completo do **AcadMarjor** foram definidos na **Missão 003**, cobrindo as 7 áreas de separação, as 9 entidades nucleares obrigatórias (+ 3 complementares), separação física entre prescrição inicial e referência executada, fotografia de sessão, algoritmo determinístico cronológico de atualização/recálculo, promoção de treino livre para modelo, 10 operações transacionais, 8 diagramas Mermaid e 4 novos ADRs (`ADR-0006` a `ADR-0009`). Nenhuma tela, código ou banco físico foi implementado.

---

## Entregáveis da Missão 003

| Entregável | Arquivo | Status |
| :--- | :--- | :--- |
| Arquitetura modular e entidades | [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) | Concluído (`7 áreas`, `9+3 entidades`) |
| Esquema SQLite e consistência | [docs/DATABASE_SCHEMA.md](./docs/DATABASE_SCHEMA.md) | Concluído (`12 tabelas`, DDL, índices, migrações) |
| Dicionário completo de dados | [docs/DATA_DICTIONARY.md](./docs/DATA_DICTIONARY.md) | Concluído (`12 tabelas`) |
| Operações transacionais e algoritmo | [docs/TRANSACTIONAL_OPERATIONS.md](./docs/TRANSACTIONAL_OPERATIONS.md) | Concluído (`TX-01` a `TX-10`) |
| Diagramas (Arquitetura, DER, Fluxos) | [docs/DIAGRAMS.md](./docs/DIAGRAMS.md) | Concluído (`8 diagramas Mermaid`) |
| Novos ADRs (`0006` a `0009`) | [docs/decisions/README.md](./docs/decisions/README.md) | Concluído (`9 ADRs` no total) |
| Atualização de contexto e governança | [docs/APP_CONTEXT.md](./docs/APP_CONTEXT.md), [AGENTS.md](./AGENTS.md), [README.md](./README.md), [CHANGELOG.md](./CHANGELOG.md) | Concluído |

---

## Entregáveis da Missão 002 (Preservados)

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
- **ADR-0006:** Arquitetura Modular Orientada a Funcionalidades com 7 áreas e Composition Root (refina `ADR-0003`).
- **ADR-0007:** Versionamento Estrutural (`structural_version`) e separação física entre prescrição inicial e referência executada (refina `ADR-0004`).
- **ADR-0008:** Fotografia de sessão, recálculo cronológico determinístico (`TX-06`) e promoção segura de treino livre (`TX-08`) (refina `ADR-0004`).
- **ADR-0009:** Consistência SQLite (`WAL`, `foreign_keys = ON`, `BEGIN IMMEDIATE`, `ON DELETE RESTRICT`, exclusão lógica, migrações com checksum e safety snapshot).

---

## Conformidade com Restrições da Missão 003

- [x] Todas as especificações e documentos existentes foram lidos antes da definição.
- [x] 7 áreas arquiteturais definidas; componentes visuais proibidos de executar SQL diretamente.
- [x] 9 entidades obrigatórias (+ 3 complementares) modeladas com chaves, restrições, índices, migrações, exclusões lógicas e recovery.
- [x] Algoritmo determinístico cronológico, tratamento de sessões interrompidas, confirmação estrutural e promoção de treino livre especificados.
- [x] `docs/APP_CONTEXT.md` e `PROJECT_STATUS.md` atualizados.
- [x] Nenhuma tela, funcionalidade, código ou banco físico criado.

---

## Próximo Passo

Aguardando instruções da **Missão 004** (ex.: scaffold técnico do projeto Expo SDK 58 com TypeScript strict, estrutura modular e configuração dos portões automatizados do Harness).
