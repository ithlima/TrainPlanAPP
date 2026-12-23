# EvoluSet

> _"Seu treino. Sua evolução."_

Aplicativo multiplataforma (Android APK direto, iOS via Web/PWA e nativo) de **registro, organização e análise de treinos de musculação**, construído com foco em **confiabilidade histórica, operação 100% offline e custo zero**.

> **Status Atual:** **Versão `1.0.0` (`EvoluSet`) — Identidade Atualizada e Distribuição APK/PWA Configurada.** Base única React Native + Expo SDK 58 rodando em **Android (APK assinado via EAS Build gratuito)**, **iOS (Web/PWA independente sem App Store)** e **Web/PWA** (`wa-sqlite.wasm` + OPFS). Guia completo de distribuição, atualização sem perda de dados e backup: [docs/DISTRIBUTION.md](./docs/DISTRIBUTION.md). _(Nota: `pixel-perfect-screenshot-main/` é referência visual do Lovable e permanece isolada fora do Git)._

---

## Instalação e Execução Rápida

Pré-requisitos: **Node.js `>= 22.13.0`**, **npm**, **Git** e Emulador Android / Expo Go / Xcode Simulator.

```bash
npm install
npm run validate   # Formatação, Lint, TypeScript, Testes e expo-doctor
npm start          # Inicia o servidor Metro do Expo
```

| Comando                    | Descrição                                                                                           |
| :------------------------- | :-------------------------------------------------------------------------------------------------- |
| `npm run validate`         | Executa toda a validação do Harness (`format:check` + `lint` + `typecheck` + `test:ci` + `doctor`). |
| `npm run test:unit`        | Executa os testes unitários em `tests/unit/`.                                                       |
| `npm run test:integration` | Executa os testes de integração (RNTL) em `tests/integration/`.                                     |
| `npm run typecheck`        | Verificação de tipos (`tsc --noEmit`).                                                              |
| `npm run lint`             | ESLint com fronteiras arquiteturais e proibição de `any`.                                           |
| `npm run format:check`     | Checagem de formatação com Prettier.                                                                |
| `npm run doctor`           | Validação Expo SDK 58 via `npx --yes expo-doctor`.                                                  |
| `npm run android`          | Executa o aplicativo no Android.                                                                    |
| `npm run ios`              | Executa o aplicativo no iOS.                                                                        |

## Backup e Distribuição Gratuita (Custo Zero)

- **Backup:** acesse **Perfil → Backup e restauração** (`/backup`) para exportar/importar JSON versionado (`v2`, retrocompatível com `v1` e backups legados `AcadMarjor`) ou exportar planilhas CSV (RFC 4180).
- **APK Android assinado (EAS Build gratuito):** `npm run build:android:apk` (perfil `preview` com `distribution: "internal"` e `android.buildType: "apk"` em [eas.json](./eas.json)).
- **Bundle Web/PWA (Cloudflare gratuito):** `npm run export:web` (gera `dist/` com `manifest.json`, `sw.js`, `_headers`, ícones e `wa-sqlite.wasm`; fallback SPA em `wrangler.jsonc`).
- **APK local (sem cota EAS):** `npm run build:android:apk:local` ou `npx expo prebuild --platform android && cd android && ./gradlew assembleRelease`.
- **Guias completos:** [docs/DISTRIBUTION.md](./docs/DISTRIBUTION.md) (instalação, atualizações sem perda de dados, PWA iPhone e backup) e [docs/SETUP_AND_CONFIGURATION.md](./docs/SETUP_AND_CONFIGURATION.md).

---

## Identidade do Produto

O **EvoluSet** (_"Seu treino. Sua evolução."_) é um **diário pessoal de musculação**, inspirado na experiência de **calendário, atividades e check-ins do GymRats**, com foco central no **registro detalhado série a série** e na **análise de evolução dos exercícios**.

- **O usuário monta seus próprios treinos** (o aplicativo **NÃO** é um gerador automático de fichas).
- **Regra absoluta de Custo Zero:** sem serviços pagos, assinaturas, APIs comerciais, infraestrutura obrigatória em nuvem ou cobrança por utilização.
- **Totalmente Offline-First:** todos os dados, gráficos e análises operam localmente no dispositivo, com suporte a exportação e importação de backups.

---

## Conceitos Fundamentais

1. **Exercício** — movimento individual de musculação cadastrado no aplicativo.
2. **Modelo de Treino** — ficha reutilizável criada pelo usuário com título, lista de exercícios e configuração individual de séries, repetições e cargas.
3. **Sessão** — execução de um treino em uma data específica (a partir de um modelo ou do zero).
4. **Histórico** — conjunto imutável de todas as sessões e resultados executados, preservados ao longo do tempo.
5. **Referência Mais Recente** — últimos resultados executados de cada série de um modelo, usados para preencher automaticamente sua próxima utilização.
6. **Check-in** — conclusão atômica de uma sessão de treino.

---

## Stack Tecnológica Definida

- **React Native** (`0.88` via Expo SDK 58)
- **TypeScript** (`strict: true`, zero `any`)
- **Expo SDK 58 estável** (`expo@^58.0.0`, verificado oficialmente em 21/12/2026)
- **Expo Router** (roteamento baseado em arquivos)
- **SQLite** via `expo-sqlite`
- **React Native SVG** (`react-native-svg`)
- **Jest** + **React Native Testing Library**
- **Git**

---

## Arquitetura Modular Orientada a Funcionalidades

Separação estrita em **7 áreas** (refinando `ADR-0003` via `ADR-0006`):

- **Presentation** (`app/` + `src/features/*/presentation/`) — telas, hooks e rotas (zero SQL)
- **Application Services** (`src/features/*/application/`) — casos de uso e `UnitOfWork`
- **Domain** (`src/features/*/domain/` + `src/shared/domain/`) — entidades, regras puras e contratos
- **Repositories** (`src/features/*/infrastructure/repositories/`) — queries parametrizadas
- **Database** (`src/database/`) — única área que importa `expo-sqlite`, migrações e recovery
- **Shared Components** (`src/shared/components/`) — primitivos acessíveis e base SVG
- **Utilities** (`src/shared/utils/`) — funções puras determinísticas

Invariantes obrigatórias:

- Nenhum histórico pode ser sobrescrito.
- Nenhuma alteração de modelo pode alterar sessões antigas.
- Prescrição inicial (`WorkoutTemplateSet`), referência executada (`TemplateSetLatestReference`) e execução (`SessionSet`) são armazenadas separadamente.

---

## Metodologia

- **Spec-Driven Development (SDD)** — toda funcionalidade nasce de especificação, requisitos, regras de negócio, critérios de aceitação e testes em `docs/specs/`.
- **Harness Engineering** — verificação obrigatória de formatação, lint, tipagem, testes, integridade de dados e compatibilidade mobile.
- **Desenvolvimento Incremental por Missões** — entregas pequenas, rastreáveis e sem antecipação de escopo.

---

## Mapa da Documentação

| Caminho                                                                                  | Descrição                                                                            |
| :--------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------- |
| [AGENTS.md](./AGENTS.md)                                                                 | Contrato obrigatório de leitura e conduta para agentes.                              |
| [PROJECT_STATUS.md](./PROJECT_STATUS.md)                                                 | Estado atual, entregas concluídas e próxima missão esperada.                         |
| [CHANGELOG.md](./CHANGELOG.md)                                                           | Histórico cronológico de entregas por missão.                                        |
| [docs/APP_CONTEXT.md](./docs/APP_CONTEXT.md)                                             | Contexto funcional e técnico completo do projeto.                                    |
| [docs/PRODUCT_SPEC.md](./docs/PRODUCT_SPEC.md)                                           | Requisitos macro (`RF-01` a `RF-18`), regras de negócio e RNFs.                      |
| [docs/REQUIREMENTS.md](./docs/REQUIREMENTS.md)                                           | Requisitos funcionais granulares dos 9 módulos e `RNF-01..08`.                       |
| [docs/BUSINESS_RULES.md](./docs/BUSINESS_RULES.md)                                       | Regras de negócio globais e por módulo, casos extremos e erros.                      |
| [docs/USER_STORIES.md](./docs/USER_STORIES.md)                                           | Histórias de usuário organizadas pelos 9 módulos.                                    |
| [docs/USER_FLOWS.md](./docs/USER_FLOWS.md)                                               | 14 fluxos de usuário com critérios Given/When/Then.                                  |
| [docs/ACCEPTANCE_CRITERIA.md](./docs/ACCEPTANCE_CRITERIA.md)                             | Catálogo mestre de 59 critérios de aceitação (`Dado/Quando/Então`).                  |
| [docs/TRACEABILITY_MATRIX.md](./docs/TRACEABILITY_MATRIX.md)                             | Matriz bidirecional de rastreabilidade dos 9 módulos.                                |
| [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)                                           | Arquitetura modular (7 áreas) e entidades do domínio.                                |
| [docs/DATABASE_SCHEMA.md](./docs/DATABASE_SCHEMA.md)                                     | Esquema SQLite completo (13 tabelas, migrações `0001` e `0002`), índices e recovery. |
| [docs/PERFORMANCE_ANALYSIS.md](./docs/PERFORMANCE_ANALYSIS.md)                           | Especificação do algoritmo determinístico de progressão e gráficos (`MOD-08`).       |
| [docs/DESIGN_SYSTEM.md](./docs/DESIGN_SYSTEM.md)                                         | Paleta claro/escuro, tipografia, espaçamentos, raios, ícones e componentes UI.       |
| [docs/SCREEN_SPECIFICATIONS.md](./docs/SCREEN_SPECIFICATIONS.md)                         | Mapa das 20 telas do produto, estados obrigatórios e serviços reais conectados.      |
| [docs/NAVIGATION_FLOWS.md](./docs/NAVIGATION_FLOWS.md)                                   | Navegação nativa por 5 abas + pilha e diagrama Mermaid dos fluxos principais.        |
| [docs/WEB_DEPLOYMENT_AUDIT.md](./docs/WEB_DEPLOYMENT_AUDIT.md)                           | Auditoria de compatibilidade Web/PWA, riscos e 13 critérios de aceitação.            |
| [docs/architecture/WEB_PWA_ARCHITECTURE.md](./docs/architecture/WEB_PWA_ARCHITECTURE.md) | Arquitetura unificada Nativo + Web/PWA, OPFS/WASM e Cloudflare Pages.                |
| [docs/DATA_DICTIONARY.md](./docs/DATA_DICTIONARY.md)                                     | Dicionário completo de colunas, tipos e restrições.                                  |
| [docs/TRANSACTIONAL_OPERATIONS.md](./docs/TRANSACTIONAL_OPERATIONS.md)                   | 10 operações transacionais (`TX-01..10`) e algoritmo determinístico de referências.  |
| [docs/SETUP_AND_CONFIGURATION.md](./docs/SETUP_AND_CONFIGURATION.md)                     | Guia de instalação, dependências, estrutura `src/` e Harness Engineering.            |
| [docs/DIAGRAMS.md](./docs/DIAGRAMS.md)                                                   | 8 diagramas Mermaid (arquitetura, DER, fluxos e estados).                            |
| [docs/decisions/README.md](./docs/decisions/README.md)                                   | Decisões Arquiteturais (`ADR-0001` a `ADR-0009`).                                    |
| [docs/specs/README.md](./docs/specs/README.md)                                           | Índice das 9 especificações SDD individuais (`001` a `009`).                         |
| [.agents/rules/](./.agents/rules/)                                                       | Regras sempre ativas de contexto, custo zero, arquitetura, SDD e Harness.            |
| [.agents/skills/sdd/SKILL.md](./.agents/skills/sdd/SKILL.md)                             | Skill de Spec-Driven Development (SDD).                                              |
| [.agents/skills/harness/SKILL.md](./.agents/skills/harness/SKILL.md)                     | Skill dos 6 portões do Harness Engineering.                                          |
| [.agents/skills/expo-mobile/SKILL.md](./.agents/skills/expo-mobile/SKILL.md)             | Skill de padrões React Native / Expo SDK 58 / SQLite / SVG.                          |
