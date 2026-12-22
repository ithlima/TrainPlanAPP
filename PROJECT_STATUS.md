# PROJECT_STATUS — AcadMarjor

> **Última atualização:** 2026-12-21
> **Missão concluída:** Missão 010 (Módulo de Análise de Desempenho `MOD-08`, Gráficos `react-native-svg` e Algoritmo Determinístico de Progressão)
> **Nota:** Missão 004 reservada ao Lovable (`pixel-perfect-screenshot-main/` é referência visual para integração futura).
> **Estado atual:** Pronto — **aguardando a Missão 011**

---

## Resumo Executivo

O **Módulo de Análise de Desempenho (`MOD-08`)** foi implementado integralmente na **Missão 010**: migração `0002_exercise_progression_settings` (13ª tabela, `user_version = 2`, backup `v2` retrocompatível com `v1`), motor puro determinístico (`src/domain/analytics/`), `PerformanceAnalysisService` (lendo exclusivamente sessões e séries `COMPLETED` de todos os modelos e treinos livres), gráficos vetoriais `react-native-svg` (`SvgLineChart`, `SvgBarChart`), `ProgressionCard` (4 estados: `Aumentar`, `Manter`, `Reavaliar`, `Dados insuficientes`, faixa alvo e incremento configuráveis, justificativas, aviso de estimativa e opção de ignorar sugestão), página individual por exercício e índice de análises. O comando mestre **`npm run validate`** passou **100%** (Prettier + ESLint + `tsc --noEmit` + **26/26 suítes / 68/68 testes** + `expo-doctor` 20/20).

---

## Entregáveis da Missão 010

| Entregável                                        | Arquivo / Local                                                                                                              | Status                              |
| :------------------------------------------------ | :--------------------------------------------------------------------------------------------------------------------------- | :---------------------------------- |
| Migração `0002`, entidade e repositório           | `0002_exercise_progression_settings.ts`, `SqliteExerciseProgressionSettingsRepository.ts`, backup `v2` (retrocompat. `v1`)   | Concluído (`13 tabelas`)            |
| Motor puro de análise e progressão                | `src/domain/analytics/` (`types.ts`, `units.ts`, `metrics.ts`, `progression.ts`)                                             | Concluído                           |
| Serviço de análise (`MOD-08`)                     | `src/services/analytics/PerformanceAnalysisService.ts`                                                                       | Concluído                           |
| Gráficos SVG, telas e rotas                       | `SvgLineChart`, `SvgBarChart`, `ProgressionCard`, `ExerciseAnalyticsScreen`, `AnalyticsOverviewScreen`, `src/app/analytics/` | Concluído                           |
| Especificação do algoritmo                        | [docs/PERFORMANCE_ANALYSIS.md](./docs/PERFORMANCE_ANALYSIS.md)                                                               | Concluído                           |
| Testes unitários, integração e UI (RNTL + SQLite) | `performance-analysis.unit.test.ts`, `performance-analysis.integration.test.ts`, `analytics-screens.integration.test.tsx`    | Concluído (`26/26 suítes`, `68/68`) |
| Validação completa (`npm run validate` + export)  | Prettier + ESLint + `tsc` + Jest + `expo-doctor` (`20/20`) + `expo export` Android/iOS                                       | Concluído                           |

---

## Entregáveis da Missão 009 (Preservados)

| Entregável                                       | Arquivo / Local                                                                                            | Status                              |
| :----------------------------------------------- | :--------------------------------------------------------------------------------------------------------- | :---------------------------------- |
| Aritmética civil pura e tipos de calendário      | `src/domain/calendar/` (`dates.ts`, `types.ts`)                                                            | Concluído                           |
| Serviço de calendário e programação semanal      | `src/services/calendar/CalendarService.ts`                                                                 | Concluído                           |
| Telas e rotas do calendário (`MOD-07`)           | `CalendarScreen`, `CalendarDayPanel`, `WeeklyScheduleScreen`, `src/app/calendar/`                          | Concluído                           |
| Integração com registro a partir de uma data     | `StartWorkoutScreen.tsx`, `src/app/sessions/start.tsx` (sugestão opcional)                                 | Concluído                           |
| Testes unitários, integração e UI (RNTL)         | `calendar-dates.unit.test.ts`, `calendar-service.integration.test.ts`, `calendar-screens.integration.test` | Concluído (`23/23 suítes`, `56/56`) |
| Validação completa (`npm run validate` + export) | Prettier + ESLint + `tsc` + Jest + `expo-doctor` (`20/20`) + `expo export` Android/iOS                     | Concluído                           |

---

## Entregáveis da Missão 008 (Preservados)

| Entregável                                         | Arquivo / Local                                                                                                      | Status                              |
| :------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------- | :---------------------------------- |
| Domínio de sessões, métricas e prontidão Check-in  | `src/domain/sessions/` (`types.ts`, `rules.ts`)                                                                      | Concluído                           |
| Serviços de sessão e read models                   | `WorkoutSessionService` (single-flight idempotente), `SessionReadModelService`                                       | Concluído                           |
| Telas e rotas finas (`MOD-04`, `MOD-05`, `MOD-06`) | `StartWorkoutScreen`, `ActiveSessionScreen`, `SessionDetailScreen`, `SessionsHistoryScreen`, `src/app/sessions/`     | Concluído                           |
| Isolamento da pasta de referência do Lovable       | `eslint.config.js`, `.prettierignore`, `tsconfig.json` (`pixel-perfect-screenshot-main/`)                            | Concluído                           |
| Testes unitários, integração e UI (RNTL + SQLite)  | `sessions-domain.unit.test.ts`, `sessions-and-references.integration.test.ts`, `sessions-flows.integration.test.tsx` | Concluído (`20/20 suítes`, `50/50`) |
| Validação completa (`npm run validate` + export)   | Prettier + ESLint + `tsc` + Jest + `expo-doctor` (`20/20`) + `expo export` Android/iOS                               | Concluído                           |

---

## Entregáveis da Missão 007 (Preservados)

| Entregável                                          | Arquivo / Local                                                                                  | Status                              |
| :-------------------------------------------------- | :----------------------------------------------------------------------------------------------- | :---------------------------------- |
| Domínio de Exercícios, Modelos e Diff/Versionamento | `src/domain/exercises/catalog.ts`, `src/domain/templates/`                                       | Concluído                           |
| Serviços de aplicação (`MOD-01`..`MOD-05`)          | `ExerciseService`, `TemplateBuilderService`, `TemplateLibraryService`                            | Concluído                           |
| Composition Root e primitivos UI acessíveis         | `src/bootstrap/`, `src/components/ui/`, `src/theme/tokens.ts`                                    | Concluído                           |
| Telas e rotas finas (Exercícios, Builder, Library)  | `src/features/exercises/`, `src/features/templates/`, `src/app/exercises/`, `src/app/templates/` | Concluído                           |
| Testes unitários, integração e UI (RNTL + SQLite)   | `tests/unit/domain/`, `tests/integration/features/`, `tests/integration/ui/`                     | Concluído (`17/17 suítes`, `42/42`) |
| Compatibilidade mobile Expo SDK 58                  | `expo-doctor` (`20/20`) + `expo export` Android/iOS (`.hbc` Hermes)                              | Concluído                           |

> **Nota sobre validação na raiz:** `npx prettier --check`, `npx eslint src tests`, `tsc --noEmit` (filtrado fora da pasta externa), `npm run test:ci`, `expo-doctor` e `expo export` passaram com zero erros/warnings. A execução global de `npm run validate` reporta erros apenas da pasta externa não rastreada `pixel-perfect-screenshot-main/` na raiz (mantida intocada).

---

## Entregáveis da Missão 006 (Preservados)

| Entregável                                       | Arquivo / Local                                                                                                             | Status                                 |
| :----------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------- | :------------------------------------- |
| Utilitários puros determinísticos                | `src/utils/` (`uuid`, `text`, `numbers`, `dates`, `sha256`, `stableStringify`, `csv`)                                       | Concluído                              |
| Entidades, erros e contratos de domínio          | `src/domain/` (`entities/types.ts`, `errors/codes.ts`, `repositories/contracts.ts`, `backup/types.ts`)                      | Concluído                              |
| Infraestrutura SQLite e migração `0001`          | `src/database/` (`expoSqliteDriver`, `AsyncMutex`, `errors`, `SqliteTransactionManager`, `MigrationRunner`, `0001_initial`) | Concluído (`12 tabelas`, `17 índices`) |
| 9 Repositórios obrigatórios + 3 de apoio         | `src/repositories/` (`Sqlite*Repository`, `createSqliteUnitOfWork.ts`)                                                      | Concluído                              |
| Serviços transacionais e Backup JSON/CSV         | `src/services/` (`WorkoutPersistenceService`, `BackupValidator`, `BackupService`)                                           | Concluído                              |
| Testes unitários e de integração em SQLite real  | `tests/helpers/`, `tests/unit/`, `tests/integration/persistence/` (5 suítes)                                                | Concluído (`12/12 suítes`, `34/34`)    |
| Verificação mobile e compatibilidade Expo SDK 58 | `expo-doctor` (`20/20`) + `expo export` Android/iOS (`.hbc` Hermes)                                                         | Concluído                              |

> **Nota sobre validação na raiz:** `npx prettier --check src tests`, `npx eslint src tests`, `npm run test:ci`, `expo-doctor` e `expo export` passaram com zero erros/warnings. A execução global de `npm run validate` (`prettier --check .`, `eslint .`, `tsc --noEmit`) reporta apenas erros provenientes da pasta externa não rastreada `pixel-perfect-screenshot-main/` presente no diretório raiz (mantida intocada).

---

## Entregáveis da Missão 005 (Preservados)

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

Aguardando instruções da **Missão 010** (ex.: módulo de Análise de Desempenho e Gráficos `react-native-svg`, tela de Backup/Restauração JSON & CSV, ou integração do front-end de referência `pixel-perfect-screenshot-main/`).
