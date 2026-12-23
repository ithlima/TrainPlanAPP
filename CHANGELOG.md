# CHANGELOG — EvoluSet (anteriormente AcadMarjor)

Todas as mudanças relevantes do projeto são registradas por missão neste arquivo.

## [1.0.0 — Identidade EvoluSet e Distribuição Gratuita APK/PWA] — 2026-12-23

### Corrigido

- **Preservação de rascunhos na execução de sessão (`ActiveSessionScreen`):** clicar em `+ Adicionar série`, `Concluir série`, `Remover série` ou remover exercício não sobrescreve mais o título do treino nem os valores de carga/repetições digitados nas demais séries. Adicionado `mergeDraftMap`, atualização funcional em `onChangeText`, handlers dedicados com estado `busy` e auto-save silencioso de carga/repetições no `onBlur` via prop opcional em `AppInput` (sem alterar `planned_*` nem concluir a série). Coberto por teste de regressão em `tests/integration/ui/sessions-flows.integration.test.tsx`.

### Alterado / Adicionado

- **Identidade comercial atualizada:** nome **`EvoluSet`** e slogan **`"Seu treino. Sua evolução."`** aplicados em `app.json` (`slug: "evoluset"`, `scheme: "evoluset"`, `package: "com.evoluset.app"`, `bundleIdentifier: "com.evoluset.app"`, `versionCode: 1`, `buildNumber: "1"`), `public/manifest.json`, `public/sw.js` (`evoluset-pwa-v1.0.0`), `src/app/+html.tsx`, `DashboardScreen`, `SettingsScreen`, `HomeBootstrapScreen`, `BrandMarkSvg`, `useAppBootstrap`, `initializeDatabase` e `BackupScreen`.
- **Preservação de dados e retrocompatibilidade:** mantido `DATABASE_NAME = 'acadmarjor.db'` para evitar perda de dados em usos prévios; `BACKUP_APP_ID` atualizado para `'EvoluSet'` com `ACCEPTED_BACKUP_APP_IDS` aceitando backups legados `'AcadMarjor'` em `BackupValidator.ts`; nomes de exportação atualizados para `evoluset-backup-AAAA-MM-DD.json` e `evoluset-*.csv`.
- **Distribuição Android via APK assinado gratuito:** criado `eas.json` (`preview` e `production` com `distribution: "internal"`, `android.buildType: "apk"`, `credentialsSource: "remote"`) e scripts `build:android:apk` / `build:android:apk:local` em `package.json`.
- **Documentação de distribuição:** criado [docs/DISTRIBUTION.md](./docs/DISTRIBUTION.md) cobrindo APK assinado, limites gratuitos do EAS Build, atualização sem perda de dados (`applicationId` + Keystore + `versionCode`), PWA iPhone sem App Store e backup/restauração JSON.
- **Testes:** adicionados testes de retrocompatibilidade de backup legado (`AcadMarjor` → `EvoluSet`) e validação de `app.json`/`eas.json` para APK assinado.

## [1.0.0 — Alinhamento Visual Pixel-Perfect (Lovable)] — 2026-12-22

### Adicionado / Alterado

- **Tipografia condensada offline (`Big Shoulders Display`):** instalados `expo-font@~58.0.12`, `expo-asset@~58.0.21` e `@expo-google-fonts/big-shoulders-display@^0.2.3`; fontes `700/800/900` carregadas em `src/app/_layout.tsx` e cacheadas no Service Worker (`acadmarjor-pwa-v1.1.0`, suporte a `.ttf/.otf/.woff/.woff2`) e `public/_headers` (`/assets/*`).
- **Primitivos UI fiéis ao protótipo Lovable (`src/components/ui/`):** novos `FloatingTabBar` (cápsula flutuante com efeito vidro + botão circular `+`), `SetTokens` (`reps × carga`), `Figure`, `DateBlock`, `SegmentedControl` e novos ícones SVG em `AppIcon`; `AppButton`, `AppInput`, `ScreenHeader`, `WeekStrip` e `StatusPill` atualizados para a identidade visual "Ferro, giz e o verde da anilha de 10 kg".
- **Layout `readableContentStyle` (`maxWidth: 640px` centralizado):** aplicado em todas as telas e modais para apresentação equilibrada na Web/Desktop e dispositivos móveis, preservando 100% do SQLite real, regras de negócio e acessibilidade.
- **Telas alinhadas:** Dashboard (`WeekStrip` direto no fundo, contador `64px`, `Figure`, `plateCard` com `SetTokens`, `Últimas atividades` com `DateBlock`), Calendário (discos circulares `36×36`, `WeekStrip` semanal, `SegmentedControl`), Treinos/Modelos/Builder, Sessões/Execução/Histórico/Detalhe, Análise de Desempenho, Exercícios, Configurações e Backup.
- **Cloudflare SPA:** removido `public/_redirects` (evita loop `100324`) e adicionado `wrangler.jsonc` (`assets.not_found_handling: "single-page-application"`).

## [1.0.0 — Web/PWA] — 2026-12-21

### Adicionado

- **Suporte oficial Expo Web/PWA (Custo Zero / Cloudflare Pages):**
  - Dependências oficiais SDK 58: `react-dom@19.3.0` e `react-native-web@~0.21.4`.
  - [metro.config.js](./metro.config.js) com extensão `.wasm` e cabeçalhos `COOP`/`COEP`/`CORP` em desenvolvimento.
  - Scripts `"web"` e `"export:web"` em `package.json` e bloco `"web"` (`bundler: "metro"`, `output: "single"`) em `app.json`.
  - Infraestrutura PWA em `public/`: `manifest.json` (`standalone`, tema `#0d0f10`), `_headers` (`COOP: same-origin`, `COEP: require-corp`, `CORP: same-origin`, `Content-Type: application/wasm`), `_redirects` (SPA fallback), `sw.js` (Service Worker versionado offline-first cacheando casca SPA, bundles JS/CSS e `wa-sqlite.wasm`), `apple-touch-icon.png` (`180×180`) e ícones `192`/`512`/`512-maskable`.
  - [src/app/+html.tsx](./src/app/+html.tsx) com meta tags Safari iPhone (`viewport-fit=cover`, `apple-mobile-web-app-capable`, `apple-touch-icon`) e registro seguro do Service Worker.
- **SQLite Web/OPFS seguro:** `WEB_SQLITE_PRAGMAS` e `getRequiredSqlitePragmas(platform)` em `src/database/config.ts` (mantendo `WAL` exclusivamente no nativo e `foreign_keys = ON` em todas as plataformas) + diagnóstico amigável em português para locks OPFS/múltiplas abas e `crossOriginIsolated` em `src/database/initializeDatabase.ts`.
- **Ergonomia de Backup na Web:** [src/features/backup/backupFileTransfer.ts](./src/features/backup/backupFileTransfer.ts) (download local de JSON/CSV e seleção de arquivo JSON via `<input type="file">`) + aviso visível em `BackupScreen.tsx` recomendando cópias periódicas de backup (especialmente no navegador / Safari iOS).
- **Documentação:** [docs/WEB_DEPLOYMENT_AUDIT.md](./docs/WEB_DEPLOYMENT_AUDIT.md), [docs/architecture/WEB_PWA_ARCHITECTURE.md](./docs/architecture/WEB_PWA_ARCHITECTURE.md) e instruções de deploy no Cloudflare Pages em [docs/SETUP_AND_CONFIGURATION.md](./docs/SETUP_AND_CONFIGURATION.md).
- **Testes:** atualizado `tests/unit/database/database-config.unit.test.ts` e criado `tests/unit/web/pwa-config.unit.test.ts`. Total: **29 suítes / 75 testes aprovados**.

### Verificações

- `npm run validate`: aprovado (`format:check`, `lint`, `typecheck`, Jest **29/29 suítes / 75/75 testes**, `expo-doctor` **20/20**).
- `npx expo install --check`: dependências alinhadas ao Expo SDK 58.
- `npx expo export --platform web --platform android --platform ios`: validados os 3 alvos incluindo `wa-sqlite.*.wasm` (`641 KB`), `worker-*.js` (`145 KB`), `manifest.json`, `sw.js`, `_headers`, `_redirects`, ícones PWA e bundles Hermes Android/iOS (`3.5 MB` cada).

## [1.0.0] — Missão 012 (Auditoria Final e Release) — 2026-12-21

### Corrigido

- **Tema claro/escuro 100% dinâmico:** migrados os 24 arquivos legados em `src/app/`, `src/bootstrap/`, `src/components/` e `src/features/` de `colors` estático para `useThemeColors()` + `createStyles(colors)`, eliminando qualquer problema de contraste ao alternar para o tema claro.
- **Revalidação de foco entre abas e rotas em pilha:** criado `src/hooks/useFocusRefreshTick.ts` e integrado às 5 abas nativas (`Início`, `Calendário`, `Treinos`, `Histórico`, `Perfil`) para atualizar automaticamente os dados ao retornar de rotas `Stack`.

### Adicionado

- **Suíte de Auditoria Final (`tests/integration/audit/release-1.0.0-audit.integration.test.tsx`):** valida de ponta a ponta os **10 cenários críticos dos modelos** (criação com 3 exercícios e séries personalizadas, execução, aumento de carga, redução de carga, alteração de reps, check-in, atualização automática das referências sem alterar prescrição inicial, imutabilidade de sessão antiga, recálculo cronológico real em edição de sessão antiga vs. recente, e promoção de treino livre em modelo sem duplicar histórico), integridade SQLite (`quick_check`/`foreign_key_check`), backup/restauração `REPLACE` e renderização em tema claro.
- **Versionamento `1.0.0`:** atualizado em `package.json`, `package-lock.json`, `app.json` (incluindo `adaptiveIcon.backgroundColor: "#15181a"`) e `SettingsScreen.tsx`.

### Documentação

- Atualizados [docs/SETUP_AND_CONFIGURATION.md](./docs/SETUP_AND_CONFIGURATION.md) (procedimentos completos de backup, compilação local Android/iOS gratuita e manutenção), [README.md](./README.md), [docs/APP_CONTEXT.md](./docs/APP_CONTEXT.md), [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md), [docs/DATABASE_SCHEMA.md](./docs/DATABASE_SCHEMA.md) e [PROJECT_STATUS.md](./PROJECT_STATUS.md).

### Verificações

- `npm run validate`: aprovado (`format:check`, `lint`, `typecheck`, Jest **28/28 suítes / 71/71 testes**, `expo-doctor` **20/20**).
- `npm run test:unit`: **9/9 suítes / 38/38 testes**.
- `npm run test:integration`: **19/19 suítes / 33/33 testes**.
- `npx expo install --check`: dependências alinhadas ao Expo SDK 58.
- `npx expo export --platform android --platform ios`: bundles Hermes `.hbc` gerados com sucesso.

## [Missão 011] — 2026-12-21

### Adicionado

- **Design System Claro/Escuro (`src/theme/`):** tokens oficiais "Ferro, giz e o verde da anilha de 10 kg" (`palettes.light`, `palettes.dark`, `platePalettes`, `getCardElevation`, `innerRadius`), `ThemeProvider` (`system | light | dark`) e hooks `useTheme()`, `useThemeColors()`, `usePlatePalette()`.
- **Componentes e Ícones Vetoriais (`src/components/ui/`):** `AppIcon` (`react-native-svg`), `StatusPill`, `WeekStrip` e atualização responsiva/tematizada de `AppButton`, `AppCard`, `AppInput`, `ChipSelector`, `EmptyState`, `ScreenHeader` e `BrandMarkSvg`.
- **Telas Definitivas (100% SQLite real):** `DashboardScreen`, `WorkoutsHubScreen`, `SettingsScreen` e `BackupScreen` (exportação JSON v2, 3 CSVs RFC 4180, validação em memória, `MERGE` e `REPLACE` com confirmação explícita).
- **Navegação Nativa (`src/app/(tabs)/`):** 5 abas (`Início`, `Calendário`, `Treinos`, `Histórico`, `Perfil`) integradas ao `Stack` de rotas secundárias (incluindo `/backup`).
- **Documentação:** criados [docs/DESIGN_SYSTEM.md](./docs/DESIGN_SYSTEM.md), [docs/SCREEN_SPECIFICATIONS.md](./docs/SCREEN_SPECIFICATIONS.md) e [docs/NAVIGATION_FLOWS.md](./docs/NAVIGATION_FLOWS.md).
- **Testes:** criado `tests/integration/ui/definitive-frontend.integration.test.tsx` e atualizado `tests/integration/app-initialization.integration.test.tsx`. Total: **27 suítes / 70 testes aprovados**.

### Alterado

- `src/app/_layout.tsx` (envolvido com `ThemeProvider` e `StatusBar` dinâmico), `src/features/sessions/ActiveSessionScreen.tsx` (`KeyboardAvoidingView`, barra de progresso acessível e fundo dinâmico), `src/features/sessions/SessionsHistoryScreen.tsx` (atalho para gráficos/análise) e remoção de `src/app/index.tsx` (substituído por `src/app/(tabs)/index.tsx`).
- [docs/specs/009-modulo-backup.md](./docs/specs/009-modulo-backup.md), [docs/APP_CONTEXT.md](./docs/APP_CONTEXT.md), [README.md](./README.md) e [PROJECT_STATUS.md](./PROJECT_STATUS.md).

## [Missão 010] — 2026-12-21

### Adicionado

- **Migração `0002_exercise_progression_settings` e Repositório:** nova tabela `exercise_progression_settings` (13ª tabela, `user_version = 2`), entidade `ExerciseProgressionSettings`, contrato `ExerciseProgressionSettingsRepository`, implementação `SqliteExerciseProgressionSettingsRepository` e inclusão em `purgeBusinessDataForReplace`.
- **Domínio Puro de Análise e Progressão (`src/domain/analytics/`):** `types.ts`, `units.ts` (`LB_TO_KG`, conversão segura sem misturar `kg`/`lb`), `metrics.ts` (filtros `30d`/`90d`/`180d`/`ALL`, PRs, 1RM Epley com guarda `>12 reps`, comparação entre sessões e períodos, séries de gráficos e `computeSvgChartGeometry`) e `progression.ts` (algoritmo determinístico com os 4 estados `Aumentar`, `Manter`, `Reavaliar`, `Dados insuficientes`, mínimo de 3 sessões comparáveis, 2 consecutivas no limite superior para aumento, guarda contra divisão por zero em carga `0`, nível de confiança, justificativas transparentes, aviso de estimativa e assinatura para ignorar sugestão).
- **Serviço (`src/services/analytics/PerformanceAnalysisService.ts`):** consome exclusivamente sessões e séries `COMPLETED` de todos os modelos e treinos livres (preservando referências independentes por modelo), persistência de configurações por exercício, ignorar/restaurar sugestão e resumo geral.
- **Gráficos `react-native-svg`, Telas e Rotas (`src/features/analytics/` e `src/app/analytics/`):** `SvgLineChart`, `SvgBarChart`, `ProgressionCard`, `ExerciseAnalyticsScreen` (`/analytics/[exerciseId]`) e `AnalyticsOverviewScreen` (`/analytics`).
- **Documentação:** criado [docs/PERFORMANCE_ANALYSIS.md](./docs/PERFORMANCE_ANALYSIS.md).
- **Testes:** `tests/unit/domain/performance-analysis.unit.test.ts`, `tests/integration/features/performance-analysis.integration.test.ts` (incluindo exclusão de planejados/`IN_PROGRESS`/`INTERRUPTED`, integração entre modelos diferentes, retificação histórica e backup `v2`) e `tests/integration/ui/analytics-screens.integration.test.tsx`. Total: **26 suítes / 68 testes aprovados**.

### Alterado

- `src/domain/backup/types.ts`, `src/services/backup/BackupValidator.ts` e `src/services/backup/BackupService.ts`: `CURRENT_SCHEMA_VERSION = 2` com suporte à coleção `exerciseProgressionSettings` e retrocompatibilidade completa para backups `schemaVersion = 1`.
- `src/components/ui/AppCard.tsx`: prop opcional `testID`.
- `src/components/bootstrap/HomeBootstrapScreen.tsx` (atalho `"Análise de desempenho"` com `ScrollView`), `src/features/exercises/ExercisesScreen.tsx` e `src/app/exercises/index.tsx` (botão `"Evolução"` por exercício).
- `tests/integration/persistence/migrations.integration.test.ts` e `tests/unit/backup/backup-validator.unit.test.ts` atualizados para `schemaVersion = 2` (13 tabelas + teste de retrocompatibilidade `v1`).
- [docs/specs/008-modulo-analise-desempenho.md](./docs/specs/008-modulo-analise-desempenho.md), [docs/DATABASE_SCHEMA.md](./docs/DATABASE_SCHEMA.md), [docs/APP_CONTEXT.md](./docs/APP_CONTEXT.md), [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md), [README.md](./README.md) e [PROJECT_STATUS.md](./PROJECT_STATUS.md).

## [Missão 009] — 2026-12-21

### Adicionado

- **Domínio de Calendário (`src/domain/calendar/`):** `dates.ts` (aritmética civil pura via `Date.UTC`, bissextos, virada de ano, `toCivilDateForOffset`, semana Segunda..Domingo e grade mensal completa sem deslocamento de fuso horário) e `types.ts` (badges, resumos de período, detalhe do dia e visão da agenda semanal).
- **Serviço (`src/services/calendar/CalendarService.ts`):** `getMonthView`, `getWeekView`, `getDayDetail`, `getWeeklySchedule`, `addWeeklyWorkout` (múltiplos modelos por dia), `setWeeklyRestDay`, `removeWeeklyScheduleEntry`, `moveWeeklyScheduleEntry`, `reorderWeeklyDayEntries`, `scheduleWorkoutForDate`, `setRestDayForDate`, `removeRestDayForDate` e `removeDateOverride`.
- **Telas e Rotas (`src/features/calendar/` e `src/app/calendar/`):** `CalendarScreen` (`Mensal | Semanal`, navegação, `Hoje`, resumo separado e legenda), `CalendarDayPanel` (ações `Adicionar novo treino`, `Adicionar treino`, descanso, modelos planejados, sessões concluídas com exercícios/séries/cargas/reps e sessões interrompidas) e `WeeklyScheduleScreen`. Rotas: `src/app/calendar/index.tsx` e `src/app/calendar/schedule.tsx`.
- **Testes:** `tests/unit/domain/calendar-dates.unit.test.ts`, `tests/integration/features/calendar-service.integration.test.ts` e `tests/integration/ui/calendar-screens.integration.test.tsx`.

### Alterado

- `src/features/sessions/StartWorkoutScreen.tsx` e `src/app/sessions/start.tsx`: suporte a `initialDate` e `suggestedTemplateIds` vindos do calendário (mostrando modelos programados como sugestão opcional).
- `src/bootstrap/createAppServices.ts`, `src/services/index.ts`, `src/domain/index.ts`, `src/features/index.ts` e `src/components/bootstrap/HomeBootstrapScreen.tsx`.
- [docs/specs/007-modulo-calendario.md](./docs/specs/007-modulo-calendario.md), [docs/APP_CONTEXT.md](./docs/APP_CONTEXT.md), [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md), [README.md](./README.md) e [PROJECT_STATUS.md](./PROJECT_STATUS.md).

## [Missão 008] — 2026-12-21

### Adicionado

- **Domínio de Sessões e Projeções (`src/domain/sessions/`):** `types.ts` (`SessionSetComparisonView`, `SessionExecutionView`, `SessionHistoryEntry`, `ExerciseProgressPoint`, `CalendarDayStatus`, `DashboardIndicators`) e `rules.ts` (`buildDefaultFreeSessionTitle`, `resolveSessionDateAndTime`, `calculateSessionMetrics` em centésimos, `validateCheckInReadiness`).
- **Serviços de Sessão e Read Models (`src/services/sessions/`):**
  - `WorkoutSessionService`: Fluxo A (`startFreeSession`), Fluxo B (`startSessionFromTemplate`), leitura enriquecida (`Inicial` / `Último` / `Atual`), auto-save por série/exercício, séries extras isoladas (`sourceTemplateSetId = null`), interrupção (`INTERRUPTED`), Check-in atômico idempotente com guarda single-flight contra duplo clique, promoção de sessão livre para modelo (`saveFreeSessionAsTemplate`) e edição posterior cronológica (`rectifyCompletedSession`).
  - `SessionReadModelService`: `listHistory`, `getExerciseProgress` (somente `COMPLETED`), `getCalendarDayStatus` e `getDashboardIndicators`.
- **Telas e Rotas (`src/features/sessions/` e `src/app/sessions/`):** `StartWorkoutScreen` (com detecção e recuperação de sessão `IN_PROGRESS`), `ActiveSessionScreen` (auto-save, `"Salvar progresso"`, decisões de séries pendentes, Check-in e interrupção), `SessionDetailScreen` (`"Salvar como modelo"` para treinos livres e `"Editar sessão concluída"` com recálculo cronológico) e `SessionsHistoryScreen` (indicadores e filtros).
- **Testes:** `tests/unit/domain/sessions-domain.unit.test.ts`, `tests/integration/features/sessions-and-references.integration.test.ts` (cobrindo os 13 cenários incluindo recuperação em arquivo `.db` temporário) e `tests/integration/ui/sessions-flows.integration.test.tsx`. Total: **20 suítes / 50 testes aprovados**.

### Alterado

- `eslint.config.js`, `.prettierignore` e `tsconfig.json`: isolada a pasta externa de referência do Lovable (`pixel-perfect-screenshot-main/`) para que `npm run validate` execute limpo em todo o projeto.
- `src/bootstrap/createAppServices.ts`, `src/services/index.ts`, `src/domain/index.ts`, `src/features/index.ts`, `src/components/bootstrap/HomeBootstrapScreen.tsx`, `TemplatesLibraryScreen.tsx`, `TemplateDetailScreen.tsx`, `src/app/templates/index.tsx` e `src/app/templates/[id]/index.tsx` (atalho `"Iniciar treino"`).
- [docs/specs/004-modulo-registro-treinos.md](./docs/specs/004-modulo-registro-treinos.md), [docs/specs/005-modulo-execucao-sessao.md](./docs/specs/005-modulo-execucao-sessao.md), [docs/specs/006-modulo-checkin.md](./docs/specs/006-modulo-checkin.md), [docs/APP_CONTEXT.md](./docs/APP_CONTEXT.md), [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md), [README.md](./README.md) e [PROJECT_STATUS.md](./PROJECT_STATUS.md).

## [Missão 007] — 2026-12-21

### Adicionado

- **Domínio de Exercícios e Modelos (`src/domain/`):** `exercises/catalog.ts` (sugestões abertas, rótulos de modalidade e validação), `templates/types.ts` (builder, biblioteca, detalhe e diff), `templates/validation.ts` (parsing decimal `,`/`.`, repetições inteiras positivas, renumeração contínua, validação `ACTIVE` vs `DRAFT`) e `templates/versioning.ts` (`analyzeTemplateDiff` detectando título, ordem, exercícios, séries e prescrição preservando IDs estáveis).
- **Serviços de aplicação (`src/services/`):** `ExerciseService`, `TemplateBuilderService` (`saveDraft`, `saveTemplate`, `templateStructureToDraft`, versionamento único por edição preservando IDs estáveis e referências das séries mantidas) e `TemplateLibraryService` (listagem, detalhe separado de referências, duplicação limpa `(cópia)`, arquivamento `TX-09`, reativação e descarte de rascunho).
- **Composition Root (`src/bootstrap/`):** `createAppServices.ts` e `AppServicesProvider.tsx` (inicialização offline do SQLite + injeção de serviços em testes).
- **Componentes UI compartilhados (`src/components/ui/`):** `AppButton`, `AppCard`, `AppInput`, `ChipSelector`, `EmptyState`, `ScreenHeader` e navegação rápida em `HomeBootstrapScreen`.
- **Telas e Rotas (Módulos 1 a 5):**
  - Exercícios: `ExerciseFormModal`, `ExercisePickerModal` (com cadastro inline sem perda do formulário) e `ExercisesScreen` (`src/app/exercises/index.tsx`).
  - Criação/Edição de Modelos (4 etapas): `TemplateBuilderScreen`, `TemplateExerciseSetsEditor`, `TemplateSummaryStep` (`src/app/templates/create.tsx` e `src/app/templates/[id]/edit.tsx`).
  - Biblioteca e Detalhes com Referências: `TemplatesLibraryScreen` e `TemplateDetailScreen` (`src/app/templates/index.tsx` e `src/app/templates/[id]/index.tsx`).
- **Testes:** `tests/unit/domain/exercises-and-templates.unit.test.ts`, `tests/integration/features/exercises-service.integration.test.ts`, `tests/integration/features/templates-builder-and-versioning.integration.test.ts`, `tests/integration/ui/exercises-screen.integration.test.tsx` e `tests/integration/ui/template-builder-and-library.integration.test.tsx`. Total: **17 suítes / 42 testes aprovados**.

### Alterado

- `src/domain/repositories/contracts.ts` e `src/repositories/helpers.ts`: suporte opcional a `skipVersionBump` para incrementar `structural_version` exatamente uma vez por edição composta.
- `src/app/_layout.tsx` (envolvido com `AppServicesProvider`), `src/theme/tokens.ts`, `src/components/index.ts`, `src/features/index.ts`, `src/services/index.ts`, `src/domain/index.ts`.
- [docs/specs/001-modulo-exercicios.md](./docs/specs/001-modulo-exercicios.md), [docs/specs/002-modulo-criacao-modelos.md](./docs/specs/002-modulo-criacao-modelos.md), [docs/specs/003-modulo-modelos-salvos.md](./docs/specs/003-modulo-modelos-salvos.md), [docs/APP_CONTEXT.md](./docs/APP_CONTEXT.md), [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md), [README.md](./README.md) e [PROJECT_STATUS.md](./PROJECT_STATUS.md).

## [Missão 006] — 2026-12-21

### Adicionado

- **Utilitários puros (`src/utils/`):** `uuid.ts`, `text.ts` (`normalizeSearchText`), `numbers.ts` (validação de carga/reps e volume em centésimos), `dates.ts` (datas civis, bissextos, horário local, ISO UTC), `sha256.ts` (FIPS 180-4 em TS puro), `stableStringify.ts` e `csv.ts` (RFC 4180 + neutralização anti-injection).
- **Domínio (`src/domain/`):** `entities/types.ts` (12 entidades 1:1 com `DATA_DICTIONARY.md`), `errors/codes.ts` (catálogo `ERR-*`), `repositories/contracts.ts` (`UnitOfWork`, `TransactionScope`, 9 repositórios obrigatórios + 3 de apoio) e `backup/types.ts`.
- **Infraestrutura SQLite (`src/database/`):** `types.ts`, `errors.ts` (mapeamento cross-realm de erros SQLite para `AppError`), `AsyncMutex.ts`, `expoSqliteDriver.ts` (`BEGIN IMMEDIATE` na mesma conexão com `PRAGMA foreign_keys = ON`), `transactions/SqliteTransactionManager.ts` (`BEGIN IMMEDIATE` + `SAVEPOINT`), `migrations/0001_initial_schema.ts` (12 tabelas e 17 índices, sendo 7 únicos parciais), `migrations/MigrationRunner.ts` (checksum SHA-256 + `PRAGMA foreign_key_check` + `user_version`) e `initializeDatabase.ts`.
- **Repositórios (`src/repositories/`):** `SqliteExerciseRepository`, `SqliteWorkoutTemplateRepository`, `SqliteWorkoutTemplateExerciseRepository`, `SqliteWorkoutTemplateSetRepository`, `SqliteTemplateSetLatestReferenceRepository` (query canônica `TX-06`), `SqliteWeeklyScheduleRepository`, `SqliteWorkoutSessionRepository`, `SqliteSessionExerciseRepository`, `SqliteSessionSetRepository`, além de `SqliteCalendarDayOverrideRepository`, `SqliteBackupAuditLogRepository`, `SqliteDatabaseMaintenanceRepository` e `createSqliteUnitOfWork.ts`.
- **Serviços transacionais e Backup (`src/services/`):** `WorkoutPersistenceService` (`TX-03`, `TX-05`, `TX-06`, `TX-07`, `TX-08`, `TX-09`), `BackupValidator` (validação integral em memória: `ERR-BKP-001..004`) e `BackupService` (exportação JSON determinística com `quick_check`/`foreign_key_check`, exportação CSV de 3 datasets, importação `MERGE` com deduplicação/remapeamento FK/guarda de `IN_PROGRESS` e `REPLACE` com confirmação explícita obrigatória e auditoria).
- **Testes:** `tests/helpers/nodeSqliteTestDriver.ts` (`node:sqlite` real), `tests/unit/utils/persistence-utils.unit.test.ts`, `tests/unit/backup/backup-validator.unit.test.ts` e 5 suítes em `tests/integration/persistence/` (`migrations`, `referential-integrity`, `repositories-and-preservation`, `backup-import-export`, `transactional-failures`). Total: **12 suítes / 34 testes aprovados**.

### Alterado

- `tests/setup/jest.setup.ts` (mock centralizado de `expo-sqlite` para evitar erro de `expo-asset` no Jest).
- [docs/DATABASE_SCHEMA.md](./docs/DATABASE_SCHEMA.md), [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md), [docs/APP_CONTEXT.md](./docs/APP_CONTEXT.md), [README.md](./README.md) e [PROJECT_STATUS.md](./PROJECT_STATUS.md).

### Restrições Cumpridas

- Nenhum pacote npm novo instalado; zero serviços pagos ou nuvem.
- Nenhuma tela de módulo de negócio criada.

## [Missão 005] — 2026-12-21

### Notas

- A **Missão 004** foi reservada para execução no Lovable.

### Adicionado

- **Base mobile Expo SDK 58 estável** (`expo@~58.1.4`, `react@19.3.0`, `react-native@0.88.2`, `expo-router@~58.1.1`, `expo-sqlite@~58.0.19`, `react-native-svg@15.16.0`):
  - `package.json`, `package-lock.json`, `app.json` (Android & iOS configurados, plugins `expo-router` e `expo-sqlite`, `typedRoutes`), `tsconfig.json` (`strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `types: ["jest"]`), `eslint.config.js` (ESLint 9 Flat Config + fronteiras arquiteturais), `.prettierrc.json`, `.prettierignore`, `jest.config.js`.
  - Ícones locais `1024x1024` em `assets/images/icon.png` e `assets/images/adaptive-icon.png`.
- **Estrutura modular em `src/` (10 pastas):**
  - `src/app/` (`_layout.tsx`, `index.tsx`, `+not-found.tsx`), `src/components/` (`BrandMarkSvg`, `ErrorFallbackView`, `GlobalErrorBoundary`, `RouteErrorBoundary`, `HomeBootstrapScreen`), `src/features/`, `src/domain/` (`AppError`, `Result`), `src/database/` (`config.ts` isolando `expo-sqlite`), `src/repositories/`, `src/services/` (`GlobalErrorReporter`), `src/hooks/` (`useAppBootstrap`), `src/theme/` (`tokens.ts`), `src/utils/` (`normalizeUnknownError`).
- **Harness Engineering e testes iniciais:**
  - Script mestre `npm run validate` (`format:check` + `lint` + `typecheck` + `test:ci` + `doctor`) e scripts separados (`test:unit`, `test:integration`, `typecheck`, `android`, `ios`, `doctor`).
  - `tests/setup/jest.setup.ts`, 3 suítes unitárias (`tests/unit/`) e 2 suítes de integração RNTL (`tests/integration/`).
- **Documentação:** [docs/SETUP_AND_CONFIGURATION.md](./docs/SETUP_AND_CONFIGURATION.md).

### Alterado

- [README.md](./README.md), [docs/APP_CONTEXT.md](./docs/APP_CONTEXT.md), [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md), [.agents/skills/harness/SKILL.md](./.agents/skills/harness/SKILL.md), [.agents/skills/expo-mobile/SKILL.md](./.agents/skills/expo-mobile/SKILL.md), [.gitignore](./.gitignore) e [PROJECT_STATUS.md](./PROJECT_STATUS.md).

### Restrições Cumpridas

- Nenhum serviço pago ou backend criado.
- Nenhum módulo de negócio nem tabela SQLite de negócio implementado antecipadamente.

## [Missão 003] — 2026-12-21

### Adicionado

- **Arquitetura modular e modelo de dados completo:**
  - [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md): arquitetura modular orientada a funcionalidades com 7 áreas (`Presentation`, `Domain`, `Application Services`, `Repositories`, `Database`, `Shared Components`, `Utilities`), Composition Root e matriz de dependências.
  - [docs/DATABASE_SCHEMA.md](./docs/DATABASE_SCHEMA.md): DDL SQLite completo para 12 tabelas (9 entidades nucleares + 3 complementares), `PRAGMAs`, FKs `ON DELETE RESTRICT`, índices únicos parciais, exclusão lógica, migrações versionadas e recuperação de falhas.
  - [docs/DATA_DICTIONARY.md](./docs/DATA_DICTIONARY.md): dicionário exaustivo de colunas, tipos SQLite/TypeScript, nulabilidade e restrições.
  - [docs/TRANSACTIONAL_OPERATIONS.md](./docs/TRANSACTIONAL_OPERATIONS.md): 10 operações transacionais (`TX-01` a `TX-10`), incluindo algoritmo determinístico cronológico de `TemplateSetLatestReference`, retificação/exclusão lógica de sessão antiga e promoção de treino livre para novo modelo.
  - [docs/DIAGRAMS.md](./docs/DIAGRAMS.md): 8 diagramas Mermaid (arquitetura, DER completo, separação prescrição/referência/sessão, sequências transacionais, algoritmo determinístico, promoção de treino livre, máquinas de estado e recovery).
- **Novos ADRs em `docs/decisions/`:**
  - [ADR-0006](./docs/decisions/0006-arquitetura-modular-orientada-a-funcionalidades.md) (refina `ADR-0003`).
  - [ADR-0007](./docs/decisions/0007-versionamento-estrutural-e-separacao-prescricao-vs-referencia.md) (refina `ADR-0004`).
  - [ADR-0008](./docs/decisions/0008-fotografia-de-sessao-recalculo-cronologico-e-promocao-treino-livre.md) (refina `ADR-0004`).
  - [ADR-0009](./docs/decisions/0009-consistencia-sqlite-transacoes-migracoes-e-exclusao-logica.md).

### Alterado

- [docs/APP_CONTEXT.md](./docs/APP_CONTEXT.md), [AGENTS.md](./AGENTS.md), [README.md](./README.md), [docs/decisions/README.md](./docs/decisions/README.md) e [PROJECT_STATUS.md](./PROJECT_STATUS.md): atualizados com a arquitetura modular, modelo de dados e `ADR-0006` a `ADR-0009`.

### Restrições Cumpridas

- Nenhuma tela, funcionalidade, arquivo de código (`.ts`/`.tsx`/`.sql`) ou banco de dados físico criado.

## [Missão 002] — 2026-12-21

### Adicionado

- **Especificação funcional completa dos 9 módulos (`MOD-01` a `MOD-09`):**
  - [docs/REQUIREMENTS.md](./docs/REQUIREMENTS.md): 68 requisitos funcionais granulares (`REQ-EX-*` a `REQ-BKP-*`) e `RNF-01` a `RNF-08`.
  - [docs/BUSINESS_RULES.md](./docs/BUSINESS_RULES.md): invariantes globais (`RN-GLB-01..08`), regras por módulo (`RN-M01..09`), casos extremos e catálogo de 25 códigos de erro (`ERR-VAL-*`, `ERR-DOM-*`, `ERR-INT-*`, `ERR-BKP-*`).
  - [docs/USER_STORIES.md](./docs/USER_STORIES.md): 35 histórias de usuário (`US-01.1` a `US-09.4`).
  - [docs/USER_FLOWS.md](./docs/USER_FLOWS.md): 14 fluxos de usuário (`FL-01` a `FL-14`) todos com critérios **Given / When / Then**, casos extremos e comportamentos de erro (incluindo os 12 passos obrigatórios de criação de modelos e o exemplo canônico `Treino 1 — Quadríceps`).
  - [docs/ACCEPTANCE_CRITERIA.md](./docs/ACCEPTANCE_CRITERIA.md): 59 critérios de aceitação consolidados (`CA-M01-01` a `CA-M09-07`) em formato `Dado / Quando / Então`.
  - [docs/TRACEABILITY_MATRIX.md](./docs/TRACEABILITY_MATRIX.md): matriz bidirecional ligando Módulos, Specs, `RF`, `REQ`, `US`, `RN`, `FL`, `CA` e Portões do Harness.
- **9 Especificações SDD individuais em `docs/specs/`:**
  - `001-modulo-exercicios.md` até `009-modulo-backup.md`, com índice atualizado em [docs/specs/README.md](./docs/specs/README.md).

### Alterado

- [docs/APP_CONTEXT.md](./docs/APP_CONTEXT.md): adicionada visão consolidada dos 9 módulos, refinamentos de domínio e mapa completo de documentos.
- [AGENTS.md](./AGENTS.md): sequência obrigatória de leitura atualizada para incluir os novos documentos de especificação.
- [README.md](./README.md) e [PROJECT_STATUS.md](./PROJECT_STATUS.md): atualizados para refletir a conclusão da Missão 002.

### Restrições Cumpridas

- Missão exclusivamente de especificação: nenhum código implementado, nenhuma tela ou banco de dados criado.

## [Missão 001] — 2026-12-21

### Adicionado

- **Controle de versão:** inicialização do repositório Git na branch `main` e criação de [.gitignore](./.gitignore) preventivo para ecossistema Node/Expo/SQLite.
- **Contexto persistente e especificações mestre:**
  - [AGENTS.md](./AGENTS.md) obrigando leitura prévia dos documentos essenciais, ativação de skills e respeito às regras invioláveis.
  - [README.md](./README.md) com visão geral do produto, stack, arquitetura, metodologia e mapa de navegação.
  - [PROJECT_STATUS.md](./PROJECT_STATUS.md) com o painel vivo do projeto.
  - [docs/APP_CONTEXT.md](./docs/APP_CONTEXT.md) com o contexto funcional e técnico completo (identidade, custo zero, offline-first, 6 conceitos fundamentais, stack Expo SDK 58 estável, arquitetura em 4 camadas e invariantes de dados).
  - [docs/PRODUCT_SPEC.md](./docs/PRODUCT_SPEC.md) detalhando os 18 requisitos funcionais obrigatórios (`RF-01` a `RF-18`), regras de negócio transversais (`RN-01` a `RN-07`), requisitos não-funcionais (`RNF-01` a `RNF-06`) e governança SDD.
  - [docs/specs/README.md](./docs/specs/README.md) estruturando o diretório de especificações individuais.
- **Decisões Arquiteturais (ADRs):**
  - [docs/decisions/README.md](./docs/decisions/README.md) com índice e template padrão.
  - [ADR-0001](./docs/decisions/0001-custo-zero-e-operacao-offline-first.md): Custo Zero e Operação 100% Offline-First.
  - [ADR-0002](./docs/decisions/0002-stack-mobile-expo-sdk-58-typescript-strict.md): Stack Mobile (React Native, TypeScript strict, Expo SDK 58 estável, Expo Router, `expo-sqlite`, `react-native-svg`, Jest, RNTL).
  - [ADR-0003](./docs/decisions/0003-arquitetura-em-camadas-e-repositorios-sqlite.md): Arquitetura em Camadas e Repositórios Isolando SQLite.
  - [ADR-0004](./docs/decisions/0004-imutabilidade-do-historico-e-separacao-planejado-vs-executado.md): Imutabilidade do Histórico e Separação Planejado vs. Executado.
  - [ADR-0005](./docs/decisions/0005-governanca-sdd-harness-e-missoes.md): Governança via SDD, Harness Engineering e Missões.
- **Regras e Skills de Agentes (`.agents/`):**
  - `.agents/rules/00-contexto-e-missoes.md`
  - `.agents/rules/01-custo-zero-e-offline.md`
  - `.agents/rules/02-arquitetura-e-integridade-dados.md`
  - `.agents/rules/03-sdd-e-harness.md`
  - `.agents/skills/sdd/SKILL.md`
  - `.agents/skills/harness/SKILL.md`
  - `.agents/skills/expo-mobile/SKILL.md`

### Restrições Cumpridas

- Nenhuma tela desenvolvida.
- Nenhum banco de dados SQLite implementado.
- Nenhuma funcionalidade ou projeto Expo inicializado antecipadamente.
