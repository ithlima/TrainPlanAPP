# PROJECT_STATUS — AcadMarjor

> **Última atualização:** 2026-12-21
> **Missão concluída:** Missão 005 (Inicialização da Base Mobile Expo SDK 58 e Harness Engineering)
> **Nota:** Missão 004 reservada ao Lovable.
> **Estado atual:** Pronto — **aguardando a Missão 006**

---

## Resumo Executivo

A base mobile multiplataforma do **AcadMarjor** foi inicializada na **Missão 005** com **Expo SDK 58 estável** (`expo@~58.1.4`, `react@19.3.0`, `react-native@0.88.2`), TypeScript `strict`, Expo Router (`src/app/`), `expo-sqlite`, `react-native-svg`, Jest 30 + `jest-expo`, React Native Testing Library v14, ESLint v9 (com fronteiras arquiteturais), Prettier, tratamento global de erros offline e tela inicial mínima. Nenhum módulo de negócio, backend ou serviço pago foi criado.

---

## Entregáveis da Missão 005

| Entregável                                         | Arquivo / Local                                                                                                            | Status                   |
| :------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------- | :----------------------- |
| Manifestos e configuração Expo (Android/iOS)       | `package.json`, `package-lock.json`, `app.json`, `assets/images/`                                                          | Concluído                |
| TypeScript strict, ESLint, Prettier e Jest         | `tsconfig.json`, `eslint.config.js`, `.prettierrc.json`, `jest.config.js`                                                  | Concluído                |
| Estrutura modular `src/` (10 pastas)               | `src/app/`, `components/`, `features/`, `domain/`, `database/`, `repositories/`, `services/`, `hooks/`, `theme/`, `utils/` | Concluído                |
| Tratamento global de erros e tela inicial mínima   | `GlobalErrorReporter`, `GlobalErrorBoundary`, `RouteErrorBoundary`, `HomeBootstrapScreen`, `BrandMarkSvg`                  | Concluído                |
| Testes iniciais (unitários + integração)           | `tests/unit/` (3 suítes), `tests/integration/` (2 suítes)                                                                  | Concluído (`8/8` testes) |
| Guia de instalação e Harness                       | [docs/SETUP_AND_CONFIGURATION.md](./docs/SETUP_AND_CONFIGURATION.md), [README.md](./README.md)                             | Concluído                |
| Verificação completa (`npm run validate` + export) | Prettier + ESLint + `tsc` + Jest + `expo-doctor` (20/20) + `expo export` Android/iOS                                       | Concluído                |

---

## Entregáveis da Missão 003 (Preservados)

| Entregável                           | Arquivo                                                                                                                          | Status                                            |
| :----------------------------------- | :------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------ |
| Arquitetura modular e entidades      | [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)                                                                                   | Concluído (`7 áreas`, `9+3 entidades`)            |
| Esquema SQLite e consistência        | [docs/DATABASE_SCHEMA.md](./docs/DATABASE_SCHEMA.md)                                                                             | Concluído (`12 tabelas`, DDL, índices, migrações) |
| Dicionário completo de dados         | [docs/DATA_DICTIONARY.md](./docs/DATA_DICTIONARY.md)                                                                             | Concluído (`12 tabelas`)                          |
| Operações transacionais e algoritmo  | [docs/TRANSACTIONAL_OPERATIONS.md](./docs/TRANSACTIONAL_OPERATIONS.md)                                                           | Concluído (`TX-01` a `TX-10`)                     |
| Diagramas (Arquitetura, DER, Fluxos) | [docs/DIAGRAMS.md](./docs/DIAGRAMS.md)                                                                                           | Concluído (`8 diagramas Mermaid`)                 |
| Novos ADRs (`0006` a `0009`)         | [docs/decisions/README.md](./docs/decisions/README.md)                                                                           | Concluído (`9 ADRs` no total)                     |
| Atualização de contexto e governança | [docs/APP_CONTEXT.md](./docs/APP_CONTEXT.md), [AGENTS.md](./AGENTS.md), [README.md](./README.md), [CHANGELOG.md](./CHANGELOG.md) | Concluído                                         |

---

## Entregáveis da Missão 002 (Preservados)

| Entregável                                | Arquivo                                                                                                                          | Status                                       |
| :---------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------- |
| Requisitos funcionais e não-funcionais    | [docs/REQUIREMENTS.md](./docs/REQUIREMENTS.md)                                                                                   | Concluído (`68 REQ` + `8 RNF`)               |
| Regras de negócio, casos extremos e erros | [docs/BUSINESS_RULES.md](./docs/BUSINESS_RULES.md)                                                                               | Concluído (`RN-GLB`, `RN-M01..09`, `25 ERR`) |
| Histórias de usuário                      | [docs/USER_STORIES.md](./docs/USER_STORIES.md)                                                                                   | Concluído (`35 US`)                          |
| Fluxos de usuário com Given/When/Then     | [docs/USER_FLOWS.md](./docs/USER_FLOWS.md)                                                                                       | Concluído (`14 FL`)                          |
| Catálogo mestre de critérios de aceitação | [docs/ACCEPTANCE_CRITERIA.md](./docs/ACCEPTANCE_CRITERIA.md)                                                                     | Concluído (`59 CA`)                          |
| Matriz de rastreabilidade                 | [docs/TRACEABILITY_MATRIX.md](./docs/TRACEABILITY_MATRIX.md)                                                                     | Concluído (100% coberto)                     |
| Specs SDD individuais (Módulos 1 a 9)     | [docs/specs/README.md](./docs/specs/README.md) (`001`–`009`)                                                                     | Concluído (`9/9`)                            |
| Atualização de contexto e governança      | [docs/APP_CONTEXT.md](./docs/APP_CONTEXT.md), [AGENTS.md](./AGENTS.md), [README.md](./README.md), [CHANGELOG.md](./CHANGELOG.md) | Concluído                                    |

---

## Entregáveis da Missão 001 (Preservados)

| Entregável                      | Arquivo                                                                      | Status    |
| :------------------------------ | :--------------------------------------------------------------------------- | :-------- |
| Contrato para agentes           | [AGENTS.md](./AGENTS.md)                                                     | Concluído |
| Apresentação do projeto         | [README.md](./README.md)                                                     | Concluído |
| Histórico de mudanças           | [CHANGELOG.md](./CHANGELOG.md)                                               | Concluído |
| Painel de status                | [PROJECT_STATUS.md](./PROJECT_STATUS.md)                                     | Concluído |
| Contexto funcional e técnico    | [docs/APP_CONTEXT.md](./docs/APP_CONTEXT.md)                                 | Concluído |
| Especificação mestre de produto | [docs/PRODUCT_SPEC.md](./docs/PRODUCT_SPEC.md)                               | Concluído |
| Estrutura de specs SDD          | [docs/specs/README.md](./docs/specs/README.md)                               | Concluído |
| Índice de ADRs + ADRs 0001–0005 | [docs/decisions/README.md](./docs/decisions/README.md)                       | Concluído |
| Regras dos agentes (4 arquivos) | [.agents/rules/](./.agents/rules/)                                           | Concluído |
| Skill SDD                       | [.agents/skills/sdd/SKILL.md](./.agents/skills/sdd/SKILL.md)                 | Concluído |
| Skill Harness                   | [.agents/skills/harness/SKILL.md](./.agents/skills/harness/SKILL.md)         | Concluído |
| Skill Expo Mobile               | [.agents/skills/expo-mobile/SKILL.md](./.agents/skills/expo-mobile/SKILL.md) | Concluído |
| Controle de versão              | `.gitignore` + repositório Git (`main`)                                      | Concluído |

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

## Conformidade com Restrições da Missão 005

- [x] Missão 004 registrada como reservada ao Lovable.
- [x] Versões estáveis verificadas oficialmente (`expo@~58.1.4`, `bundledNativeModules.json` e `expo-template-default@58.0.40`).
- [x] Nenhum serviço pago, backend ou dependência desnecessária instalada.
- [x] Nenhum módulo de negócio ou tabela SQLite de negócio implementado antecipadamente.
- [x] Bundle Android e iOS exportado e verificado via `npx expo export`, e `npm run validate` aprovado integralmente.

---

## Próximo Passo

Aguardando instruções da **Missão 006** (ex.: camada de banco `expo-sqlite` com migração `0001_initial_schema` e testes de integridade, ou especificação/implementação do Módulo 1 — Exercícios).
