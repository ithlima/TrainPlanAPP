# APP_CONTEXT — AcadMarjor

> **Documento-fonte do contexto funcional e técnico completo do projeto.**
> Todo agente ou desenvolvedor **DEVE** ler este documento antes de planejar, especificar ou alterar qualquer parte do repositório.

---

## 1. Identidade e Propósito do Produto

O **AcadMarjor** é um aplicativo multiplataforma (iOS e Android) que funciona como um **diário pessoal de musculação**, inspirado na experiência de **calendário, atividades e check-ins do GymRats**, mas com foco principal no **registro detalhado série a série** e na **análise da evolução dos exercícios ao longo do tempo**.

### Princípio Central de Produto

- O **AcadMarjor NÃO é um criador automático de fichas**.
- O aplicativo não prescreve treinos, não usa IA para gerar planilhas e não substitui a decisão do usuário.
- O **usuário** é o único responsável por cadastrar exercícios, montar seus modelos de treino, organizá-los no calendário e registrar suas execuções.

---

## 2. Regra Econômica e Operacional Absoluta

- **Custo Zero**: é estritamente proibido introduzir serviços pagos, assinaturas, APIs comerciais, provedores de IA tarifados, BaaS/infraestrutura obrigatória em nuvem ou qualquer dependência com cobrança por utilização.
- **100% Offline-First**: todas as funcionalidades principais (cadastros, modelos, sessões, check-ins, histórico, calendário, gráficos, análises de desempenho e exportação/importação de backup) devem operar integralmente no dispositivo local, sem exigir conexão com a internet.
- **Portabilidade sem Nuvem**: a preservação e transferência de dados entre dispositivos ocorre via **exportação e importação de backups em arquivo local** (sob controle total do usuário).

---

## 3. Linguagem Ubíqua e Conceitos Fundamentais

Estes seis conceitos definem o vocabulário oficial do domínio, da documentação, do código e dos testes:

| Conceito                    | Definição Oficial                                                                                                                               | Regras Essenciais                                                                                                                                                                                                     |
| :-------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Exercício**               | Movimento individual de musculação cadastrado no aplicativo.                                                                                    | Pode ser reutilizado em múltiplos modelos e sessões. Seu vínculo histórico nunca é perdido mesmo que o catálogo mude.                                                                                                 |
| **Modelo de Treino**        | Ficha reutilizável criada pelo usuário, contendo título, lista ordenada de exercícios e configuração individual de séries, repetições e cargas. | Representa uma **intenção/planejamento**. Não armazena resultados históricos concluídos. Alterá-lo nunca altera sessões antigas.                                                                                      |
| **Sessão**                  | Execução concreta de um treino em uma data específica.                                                                                          | Pode ser iniciada a partir de um **Modelo de Treino** ou **do zero**. Durante a execução, permite alterar livremente cargas, repetições e séries sem afetar o histórico passado nem o modelo original até o check-in. |
| **Histórico**               | Conjunto de todas as sessões concluídas e resultados efetivamente executados, preservados ao longo do tempo.                                    | É **imutável** (append-only por natureza). Nenhum registro histórico pode ser sobrescrito por edições de modelo ou novas sessões.                                                                                     |
| **Referência Mais Recente** | Últimos resultados efetivamente executados de cada série de um modelo.                                                                          | Usada exclusivamente para **pré-preencher automaticamente** a próxima utilização daquele modelo. Atualiza-se apenas no **Check-in** de uma sessão vinculada ao modelo.                                                |
| **Check-in**                | Ato formal de conclusão de uma sessão de treino.                                                                                                | Operação **atômica** que consolida a sessão no Histórico, registra a atividade no Calendário e, se houver modelo vinculado, atualiza a Referência Mais Recente desse modelo.                                          |

### Conceitos Complementares

- **Calendário de Treinos**: visão temporal (inspirada no GymRats) que permite organizar modelos nos dias desejados e visualizar dias com check-ins realizados.
- **Análise de Desempenho**: cálculos determinísticos e locais (sem IA paga e sem rede) sobre o Histórico, como progressão de carga, volume total, recordes pessoais (PRs), frequência e consistência.
- **Backup Local**: arquivo estruturado e versionado contendo o estado completo do diário para exportação e importação com validação de integridade.

---

## 4. Stack Tecnológica Definida

Versão estável do Expo SDK oficialmente verificada em **21/12/2026**: **Expo SDK 58** (`expo@^58.0.0`, SDK 59 ainda em beta público).

| Camada / Necessidade | Tecnologia Oficial                                                         | Observações                                                                                          |
| :------------------- | :------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------- |
| Framework Mobile     | **React Native** (`0.88` via Expo SDK 58)                                  | Multiplataforma iOS e Android.                                                                       |
| Linguagem            | **TypeScript** (`strict: true`)                                            | Tipagem estrita obrigatória; uso de `any` proibido.                                                  |
| Plataforma           | **Expo SDK 58 estável** (`expo@^58.0.0`, React `19.3.0`, Node `>=22.13.x`) | Caso a especificação seja revisada no futuro, revalidar a versão estável oficial antes de atualizar. |
| Roteamento           | **Expo Router**                                                            | Navegação declarativa baseada em arquivos em `src/app/`.                                             |
| Persistência Local   | **SQLite** via `expo-sqlite`                                               | Banco relacional embarcado, transações ACID e migrações versionadas.                                 |
| Gráficos             | **React Native SVG** (`react-native-svg`)                                  | Renderização vetorial nativa 100% offline e gratuita.                                                |
| Testes Automatizados | **Jest** + **React Native Testing Library**                                | Testes unitários, de domínio, serviços, repositórios/integridade e interface.                        |
| Versionamento        | **Git**                                                                    | Commits organizados por missão na branch `main`.                                                     |

---

## 5. Arquitetura Modular Orientada a Funcionalidades (Definida na Missão 003)

O projeto adota **arquitetura modular orientada a funcionalidades (`src/features/<feature>/`)** refinando as fronteiras unidirecionais do `ADR-0003` em **7 separações de responsabilidade** ([ADR-0006](./decisions/0006-arquitetura-modular-orientada-a-funcionalidades.md)):

1. **Presentation** (`app/` + `src/features/<feature>/presentation/`): rotas finas Expo Router, telas, formulários, hooks e componentes locais. **Zero SQL e zero import de `expo-sqlite`.**
2. **Domain** (`src/features/<feature>/domain/` + `src/shared/domain/`): entidades, value objects, regras puras, algoritmos determinísticos e contratos (interfaces) de repositório. **Zero React, Expo ou SQLite.**
3. **Application Services** (`src/features/<feature>/application/`): casos de uso, comandos/DTOs e orquestração transacional via `UnitOfWork`. **Zero SQL inline e zero UI.**
4. **Repositories** (`src/features/<feature>/infrastructure/repositories/`): implementações concretas dos contratos de repositório e queries parametrizadas sobre `SqlExecutor`.
5. **Database** (`src/database/`): única camada autorizada a importar `expo-sqlite` (conexão, PRAGMAs, migrações versionadas, `SqliteUnitOfWork` e recuperação de falhas).
6. **Shared Components** (`src/shared/components/`): primitivos visuais acessíveis e componentes base `react-native-svg` sem regra de negócio.
7. **Utilities** (`src/shared/utils/`): funções puras determinísticas (UUID offline, datas civis `YYYY-MM-DD`, aritmética decimal em centésimos, hash SHA-256, escape CSV RFC 4180).

Um Composition Root único (`src/bootstrap/`) conecta `Database` → `Repositories` → `Application Services` → `Presentation`. Detalhes completos em [ARCHITECTURE.md](./ARCHITECTURE.md) e [DIAGRAMS.md](./DIAGRAMS.md).

### Base Física Inicializada (Missão 005) e Persistência Local (Missão 006)

Na Missão 005 a base Expo SDK 58 foi inicializada em `src/` com os diretórios: `src/app/`, `src/components/`, `src/features/`, `src/domain/`, `src/database/`, `src/repositories/`, `src/services/`, `src/hooks/`, `src/theme/` e `src/utils/` (além de `tests/unit/`, `tests/integration/` e `assets/images/`).

Na **Missão 006** foi implementada a **camada de persistência local SQLite** (`expo-sqlite`), incluindo migração versionada `0001_initial_schema` (12 tabelas, 17 índices, FKs `ON DELETE RESTRICT` e `CHECK` constraints), os 9 repositórios obrigatórios (+ 3 repositórios de apoio), transações `BEGIN IMMEDIATE` + `SAVEPOINT`, preservação estrita de prescrição/referência/planejado/executado, `WorkoutPersistenceService` (`TX-03`, `TX-05`, `TX-06`, `TX-07`, `TX-08`, `TX-09`), `BackupService` (JSON versionado com validação/deduplicação/`MERGE`/`REPLACE` confirmado e CSV RFC 4180 anti-injection) e testes de integração sobre SQLite real (`node:sqlite` em `tests/helpers/`).

Na **Missão 007** foram implementados os **módulos de Exercícios, Criação de Modelos (4 etapas), Biblioteca de Modelos, Referências de Desempenho (somente leitura na ficha) e Edição/Versionamento**: Composition Root (`src/bootstrap/`), primitivos acessíveis (`src/components/ui/`), domínio puro (`src/domain/exercises/`, `src/domain/templates/`), serviços (`ExerciseService`, `TemplateBuilderService`, `TemplateLibraryService`), telas em `src/features/exercises/` e `src/features/templates/` e rotas finas em `src/app/`.

Na **Missão 008** foram implementados integralmente os **dois caminhos de registro de treino** (Fluxo A — `Adicionar novo treino` livre, com opção de salvar como modelo sem duplicar a sessão; Fluxo B — `Adicionar treino` baseado em modelo com pré-preenchimento pelas últimas referências ou valores iniciais e exibição separada de `Inicial`, `Último` e `Atual`), **execução série a série com auto-save e séries extras isoladas**, **conclusão/Check-in atômico idempotente** (guarda single-flight), **interrupção segura**, **edição posterior com recálculo cronológico real (`TX-07` + `TX-06`)**, **recuperação de sessão `IN_PROGRESS` após fechamento inesperado**, e projeções de histórico, calendário, gráficos e indicadores (`SessionReadModelService`).

Na **Missão 009** foi implementado o **Calendário completo (mensal e semanal) e a Programação Semanal** (`src/domain/calendar/`, `CalendarService`, `CalendarScreen`, `CalendarDayPanel`, `WeeklyScheduleScreen`, `src/app/calendar/`): aritmética civil via `Date.UTC` (sem deslocamentos por fuso horário/DST), múltiplos modelos por dia da semana, descanso semanal/pontual, reorganização sem afetar sessões antigas, sugestão opcional de modelo programado ao registrar treino a partir de uma data e consulta detalhada do histórico diário (planejados, concluídos, interrompidos, exercícios, séries, cargas e repetições).

Na **Missão 010** foi implementado o **Módulo de Análise de Desempenho (`MOD-08`)**: migração `0002_exercise_progression_settings` (`13 tabelas`, backup `schemaVersion = 2` retrocompatível com `v1`), motor puro determinístico (`src/domain/analytics/` — PRs, 1RM Epley, comparações entre sessões e períodos, conversão/filtro de unidades `kg`/`lb`, geometria SVG e algoritmo de progressão com os 4 estados `Aumentar`, `Manter`, `Reavaliar`, `Dados insuficientes`), `PerformanceAnalysisService` (lendo exclusivamente sessões `COMPLETED` de todos os modelos e treinos livres sem alterar referências por modelo), gráficos nativos `react-native-svg` (`SvgLineChart`, `SvgBarChart`), `ProgressionCard` (faixa alvo configurável, cálculo transparente, aviso de estimativa e opção de ignorar sugestão), página individual por exercício (`src/app/analytics/[exerciseId].tsx`) e índice (`src/app/analytics/index.tsx`). Detalhes em [PERFORMANCE_ANALYSIS.md](./PERFORMANCE_ANALYSIS.md).

Na **Missão 011** foi implementado o **Frontend Definitivo em React Native + Expo**, orientado visualmente pela referência do Lovable (`pixel-perfect-screenshot-main/expo/` — "Ferro, giz e o verde da anilha de 10 kg"): design system claro e escuro (`src/theme/tokens.ts`, `ThemeProvider`), ícones vetoriais `react-native-svg` (`AppIcon`), componentes compartilhados (`WeekStrip`, `StatusPill`, `AppButton`, `AppCard`, `AppInput`, `ChipSelector`, `EmptyState`, `ScreenHeader`, `BrandMarkSvg`), navegação nativa por 5 abas no Expo Router (`Início`, `Calendário`, `Treinos`, `Histórico`, `Perfil`) + pilha para rotas secundárias, e telas definitivas 100% conectadas ao SQLite real (`DashboardScreen`, `WorkoutsHubScreen`, `SettingsScreen`, `BackupScreen` com JSON v2 / 3 CSVs / validação / `MERGE` / `REPLACE` confirmado), além de `KeyboardAvoidingView` e barra de progresso acessível em `ActiveSessionScreen`. Documentação completa em [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md), [SCREEN_SPECIFICATIONS.md](./SCREEN_SPECIFICATIONS.md) e [NAVIGATION_FLOWS.md](./NAVIGATION_FLOWS.md).

Na **Missão 012 (Auditoria Final — Versão `1.0.0`)** foram auditados e corrigidos os 2 achados técnicos/visuais: (1) unificação 100% dinâmica do tema claro/escuro em todos os 24 arquivos legados (`useThemeColors` + `createStyles(colors)`, eliminando qualquer import estático de `colors` em `src/app`, `src/bootstrap`, `src/components` e `src/features`), e (2) criação de `useFocusRefreshTick` para recarregar automaticamente as 5 abas nativas ao retornar de rotas `Stack`. Validados todos os **10 cenários críticos de modelos, referências, imutabilidade, recálculo cronológico e promoção livre** na suíte `release-1.0.0-audit.integration.test.tsx` (`28/28 suítes`, `71/71 testes`, `expo-doctor 20/20`, `expo install --check` OK).

Na **Atualização Oficial de Escopo Web/PWA (`v1.0.0`)**, o AcadMarjor passou a suportar também **Web/PWA estático no Cloudflare Pages (plano gratuito)** mantendo **Android nativo**, **iOS nativo** e **SQLite local** como banco principal (`wa-sqlite.wasm` + OPFS na Web, sem backend, sem autenticação e sem envio de dados): `react-dom`, `react-native-web`, `metro.config.js` (`.wasm` + `COOP`/`COEP`/`CORP`), `PRAGMAs` Web seguros em `src/database/config.ts`, `public/manifest.json`, `public/_headers`, `public/_redirects`, `public/sw.js`, ícones PWA (`180`/`192`/`512`/`maskable`), `src/app/+html.tsx`, download/upload local de backup na Web e orientação de backup periódico (`29/29 suítes`, `75/75 testes`, export multiplataforma Web/Android/iOS aprovado). Detalhes em [WEB_DEPLOYMENT_AUDIT.md](./WEB_DEPLOYMENT_AUDIT.md) e [WEB_PWA_ARCHITECTURE.md](./architecture/WEB_PWA_ARCHITECTURE.md). A pasta `pixel-perfect-screenshot-main/` permanece isolada e não rastreada no Git. Detalhes de instalação, backup, compilação e manutenção em [SETUP_AND_CONFIGURATION.md](./SETUP_AND_CONFIGURATION.md).

---

## 6. Modelo de Dados e Invariantes Inegociáveis

O esquema SQLite completo (**13 tabelas** — 9 entidades nucleares + 4 complementares, `user_version = 2`) está especificado em [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) e [DATA_DICTIONARY.md](./DATA_DICTIONARY.md):

- **9 entidades nucleares:** `Exercise`, `WorkoutTemplate` (`structural_version`), `WorkoutTemplateExercise` (ID estável + fotografia), `WorkoutTemplateSet` (`initial_load`/`initial_reps`), `TemplateSetLatestReference` (tabela fisicamente separada), `WeeklySchedule`, `WorkoutSession` (snapshot + `FREE`/`TEMPLATE_BASED`), `SessionExercise` (fotografia) e `SessionSet` (`planned_*` separado de `executed_*`).
- **4 tabelas complementares:** `CalendarDayOverride`, `SchemaMigration`, `BackupAuditLog` e `ExerciseProgressionSettings` (migração `0002`, Missão 010).

### Invariantes e Garantias de Consistência

1. **Imutabilidade do Histórico**: nenhuma sessão concluída (`COMPLETED`) é sobrescrita por novas sessões ou edições de modelo.
2. **Isolamento de Modelos**: sessões guardam snapshots próprios; alterar ou arquivar um modelo nunca altera sessões antigas.
3. **Separação Prescrição vs. Referência vs. Executado**: `workout_template_sets` preserva sempre `initial_load`/`initial_reps`; `template_set_latest_references` guarda a última execução separadamente; `session_sets` separa `planned_*` de `executed_*`.
4. **Atualização Determinística Cronológica (`TX-06`)**: referências vêm sempre da sessão `COMPLETED` cronologicamente mais recente (`session_date DESC, completed_at DESC, started_at DESC, updated_at DESC, id DESC`). Editar ou excluir logicamente uma sessão antiga recalcula as referências; sessões `IN_PROGRESS`/`INTERRUPTED` nunca substituem referências.
5. **Isolamento Estrutural & Confirmação Explícita**: séries extras na execução nascem com `source_template_set_id = NULL` e não alteram o modelo; mudar estrutura do modelo exige confirmação explícita e incrementa `structural_version`.
6. **Promoção de Treino Livre (`TX-08`)**: salvar uma sessão `FREE` como modelo cria um novo `WorkoutTemplate` copiando resultados executados como valores iniciais e preservando a sessão livre original intacta.
7. **Consistência SQLite (`ADR-0009`)**: `WAL`, `foreign_keys = ON`, `BEGIN IMMEDIATE`, `ON DELETE RESTRICT`, exclusão lógica (`deleted_at`), migrações com checksum e `PRAGMA foreign_key_check`.
8. **Distinção Temporal**: data civil local (`YYYY-MM-DD`) e `local_start_time` para calendário/cronologia; timestamps ISO-8601 UTC + `timezone_offset_minutes` para auditoria técnica.

---

## 7. Metodologia de Engenharia

O desenvolvimento segue cinco pilares contínuos:

1. **Spec-Driven Development (SDD)**: toda funcionalidade deve possuir, antes de qualquer implementação, documentação em `docs/specs/` contendo Especificação, Requisitos, Regras de Negócio, Critérios de Aceitação e Testes.
2. **Harness Engineering**: toda alteração passa por seis mecanismos verificáveis — Formatação, Lint (incluindo fronteiras de camadas), Tipagem (`tsc --noEmit`), Testes automatizados, Integridade de dados e Compatibilidade mobile.
3. **Desenvolvimento Incremental por Missões**: cada missão tem escopo fechado e explicitamente autorizado. Não antecipar telas, banco ou features de missões futuras.
4. **Documentação Persistente**: `PROJECT_STATUS.md`, `CHANGELOG.md`, `docs/APP_CONTEXT.md`, `docs/PRODUCT_SPEC.md`, `docs/decisions/` e `docs/specs/` são mantidos vivos e sincronizados com o repositório.
5. **Versionamento Git**: commits objetivos e rastreáveis por missão na branch `main`.

---

## 8. Arquitetura Funcional em 9 Módulos (Definida na Missão 002)

O escopo funcional completo do AcadMarjor está organizado em **9 módulos integrados**:

| Módulo   | Nome                | Resumo Funcional e Refinamentos de Domínio                                                                                                                                                                                                                                                     | Spec SDD                                        |
| :------- | :------------------ | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------- |
| `MOD-01` | Exercícios          | Catálogo aberto (sem lista fechada obrigatória), grupo muscular e equipamento sugeridos/livres, 5 modalidades de carga, unidade padrão (`kg`/`lb`), edição, arquivamento lógico, pesquisa e cadastro inline.                                                                                   | [001](./specs/001-modulo-exercicios.md)         |
| `MOD-02` | Criação de Modelos  | Formulário obrigatório de 12 passos, lista numerada/ordenável de exercícios e séries individuais (repetições inteiras `>= 1`, cargas decimais `>= 0`, unidade identificável), quantidades heterogêneas e rascunho seguro (`DRAFT` → `ACTIVE`).                                                 | [002](./specs/002-modulo-criacao-modelos.md)    |
| `MOD-03` | Modelos Salvos      | Biblioteca (`Ativos`, `Rascunhos`, `Arquivados`), pesquisa por título/exercício, edição isolada do histórico, duplicação limpa, arquivamento, reutilização e visualização dos últimos resultados executados separados dos planejados.                                                          | [003](./specs/003-modulo-modelos-salvos.md)     |
| `MOD-04` | Registro de Treinos | Duas entradas obrigatórias: **Opção A `Adicionar novo treino`** (do zero, `sourceTemplateId = null`) e **Opção B `Adicionar treino`** (a partir de modelo ativo, pré-preenchido pela `Referência Mais Recente` ou pelo planejado), com proteção contra sessão `IN_PROGRESS` aberta.            | [004](./specs/004-modulo-registro-treinos.md)   |
| `MOD-05` | Execução            | Edição livre durante a sessão (carga, repetições, quantidade/ordem de séries e exercícios), marcação explícita de séries concluídas, observações e `auto-save` local contínuo sem contaminar histórico ou gráficos.                                                                            | [005](./specs/005-modulo-execucao-sessao.md)    |
| `MOD-06` | Check-in            | Conclusão atômica (`COMPLETED`) registrando data civil local, horário, snapshot de exercícios, séries executadas, cargas, repetições e modelo de origem; tratamento explícito de séries pendentes e atualização automática da `Referência Mais Recente` apenas para check-ins não retroativos. | [006](./specs/006-modulo-checkin.md)            |
| `MOD-07` | Calendário          | Visões mensal e semanal, treinos programados (data única ou recorrência), treinos realizados, dias de descanso (com convivência segura caso haja check-in) e acesso direto ao histórico imutável por data.                                                                                     | [007](./specs/007-modulo-calendario.md)         |
| `MOD-08` | Análise             | Evolução por exercício, gráficos vetoriais `react-native-svg` (cargas, repetições e volume — com destaque em reps para peso corporal), comparação entre sessões, PRs e estimativa determinística de progressão (1RM Epley para `1..12 reps`).                                                  | [008](./specs/008-modulo-analise-desempenho.md) |
| `MOD-09` | Backup              | Exportação completa lossless em **JSON** versionado (com hash e contagens), exportação analítica em **CSV** (RFC 4180 + anti-CSV Injection), importação JSON validada em memória, deduplicação (`Mesclar sem duplicar`) e transação atômica com rollback total.                                | [009](./specs/009-modulo-backup.md)             |

---

## 9. Mapa de Documentos Essenciais

| Documento                                                    | Finalidade                                                                                         |
| :----------------------------------------------------------- | :------------------------------------------------------------------------------------------------- |
| [AGENTS.md](../AGENTS.md)                                    | Contrato obrigatório de leitura, regras e skills para todo agente.                                 |
| [PROJECT_STATUS.md](../PROJECT_STATUS.md)                    | Estado atual, missão vigente, entregáveis concluídos e próximos passos.                            |
| [PRODUCT_SPEC.md](./PRODUCT_SPEC.md)                         | Requisitos macro (`RF-01` a `RF-18`), regras transversais e RNFs.                                  |
| [REQUIREMENTS.md](./REQUIREMENTS.md)                         | Requisitos funcionais granulares dos 9 módulos (`REQ-*`) e `RNF-01..08`.                           |
| [BUSINESS_RULES.md](./BUSINESS_RULES.md)                     | Invariantes globais, regras por módulo (`RN-M01..09`), casos extremos e códigos de erro (`ERR-*`). |
| [USER_STORIES.md](./USER_STORIES.md)                         | 35 Histórias de Usuário cobrindo os 9 módulos.                                                     |
| [USER_FLOWS.md](./USER_FLOWS.md)                             | 14 Fluxos de Usuário completos com critérios Given/When/Then.                                      |
| [ACCEPTANCE_CRITERIA.md](./ACCEPTANCE_CRITERIA.md)           | Catálogo mestre de 59 Critérios de Aceitação (`Dado/Quando/Então`).                                |
| [TRACEABILITY_MATRIX.md](./TRACEABILITY_MATRIX.md)           | Matriz bidirecional ligando Módulos, Specs, `RF`, `REQ`, `US`, `RN`, `FL` e `CA`.                  |
| [ARCHITECTURE.md](./ARCHITECTURE.md)                         | Arquitetura modular orientada a funcionalidades (7 áreas) e entidades.                             |
| [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md)                   | DDL SQLite completo (12 tabelas), FKs, índices, migrações e recovery.                              |
| [DATA_DICTIONARY.md](./DATA_DICTIONARY.md)                   | Dicionário de dados de todas as colunas, tipos e restrições.                                       |
| [TRANSACTIONAL_OPERATIONS.md](./TRANSACTIONAL_OPERATIONS.md) | 10 operações transacionais (`TX-01..10`) e algoritmo cronológico determinístico.                   |
| [SETUP_AND_CONFIGURATION.md](./SETUP_AND_CONFIGURATION.md)   | Guia de instalação, versões verificadas, estrutura `src/` e comandos do Harness.                   |
| [DIAGRAMS.md](./DIAGRAMS.md)                                 | 8 diagramas Mermaid (arquitetura, DER, fluxos, estados e recovery).                                |
| [decisions/README.md](./decisions/README.md)                 | Índice e histórico de Decisões Arquiteturais (`ADR-0001` a `ADR-0009`).                            |
| [specs/README.md](./specs/README.md)                         | Índice das 9 especificações SDD individuais (`001` a `009`).                                       |
| [CHANGELOG.md](../CHANGELOG.md)                              | Registro cronológico de entregas por missão.                                                       |
