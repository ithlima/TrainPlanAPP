# ARCHITECTURE — Arquitetura Modular e Modelo de Entidades

> **Projeto:** AcadMarjor
> **Missão:** Missão 003 (Arquitetura Modular e Modelo de Dados Completo)
> **Status:** Definida na Missão 003; esqueleto físico inicializado na Missão 005; persistência local na Missão 006; Exercícios, Modelos, Biblioteca e Versionamento na Missão 007; Sessões (Fluxos A e B), Execução, Check-in e Read Models na Missão 008; Calendário mensal/semanal e Programação Semanal na Missão 009; **Análise de Desempenho (`MOD-08`), gráficos SVG e motor determinístico de progressão (migração `0002`) implementados na Missão 010**.
> **Documentos relacionados:** [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) · [DATA_DICTIONARY.md](./DATA_DICTIONARY.md) · [TRANSACTIONAL_OPERATIONS.md](./TRANSACTIONAL_OPERATIONS.md) · [DIAGRAMS.md](./DIAGRAMS.md) · [ADR-0006](./decisions/0006-arquitetura-modular-orientada-a-funcionalidades.md)

---

## 1. Visão Geral

O AcadMarjor adota uma **Arquitetura Modular Orientada a Funcionalidades (Feature-Sliced)** combinada com **Clean Layering estrito** em **7 áreas de responsabilidade**. Essa abordagem refina a separação em 4 camadas do [ADR-0003](./decisions/0003-arquitetura-em-camadas-e-repositorios-sqlite.md), mantendo a regra central:

> **Os componentes visuais (`app/` e `Presentation`) nunca realizam operações SQL diretamente, nunca importam `expo-sqlite` e nunca contêm regras de negócio.**

A arquitetura preserva integralmente:

- **Custo Zero e 100% Offline-First** ([ADR-0001](./decisions/0001-custo-zero-e-operacao-offline-first.md)).
- **Stack Oficial** Expo SDK 58 estável + React Native 0.88 + TypeScript `strict` (zero `any`) + Expo Router + `expo-sqlite` + `react-native-svg` + Jest/RNTL ([ADR-0002](./decisions/0002-stack-mobile-expo-sdk-58-typescript-strict.md)).
- **Imutabilidade do histórico**, **fotografia (snapshot) por sessão** e **separação física entre prescrição inicial e resultados executados** ([ADR-0004](./decisions/0004-imutabilidade-do-historico-e-separacao-planejado-vs-executado.md), [ADR-0007](./decisions/0007-versionamento-estrutural-e-separacao-prescricao-vs-referencia.md), [ADR-0008](./decisions/0008-fotografia-de-sessao-recalculo-cronologico-e-promocao-treino-livre.md)).

---

## 2. As 7 Separações Obrigatórias de Responsabilidade

| #   | Camada / Módulo          | Caminho Alvo (Futuro)                                   | Responsabilidade Principal                                                                                                                                                                             | Proibições Absolutas                                                                                                     |
| :-- | :----------------------- | :------------------------------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------- |
| 1   | **Presentation**         | `app/` + `src/features/<feature>/presentation/`         | Rotas finas Expo Router, telas, formulários, estado de apresentação (hooks/view-models) e componentes locais da feature.                                                                               | Executar SQL, importar `expo-sqlite`, `src/database/` ou repositórios concretos; implementar fórmulas/regras de negócio. |
| 2   | **Domain**               | `src/features/<feature>/domain/` + `src/shared/domain/` | Entidades, Value Objects, enums, erros tipados, validações puras, algoritmos determinísticos (análise, comparação, seleção cronológica) e **interfaces (contratos) de repositório**.                   | Importar React, React Native, Expo, `expo-sqlite`, `Application`, `Repositories` ou `Database`.                          |
| 3   | **Application Services** | `src/features/<feature>/application/`                   | Casos de uso, comandos/DTOs, coordenação entre múltiplos repositórios e abertura de transações via abstração `UnitOfWork` / `TransactionRunner`.                                                       | SQL inline, import direto de `expo-sqlite` e componentes visuais.                                                        |
| 4   | **Repositories**         | `src/features/<feature>/infrastructure/repositories/`   | Implementação concreta dos contratos de repositório definidos no Domínio, mapeadores `Row <-> Domain` e queries SQL parametrizadas sobre `SqlExecutor`.                                                | Conter lógica de navegação/UI ou abrir conexões globais diretamente fora do `Database`.                                  |
| 5   | **Database**             | `src/database/`                                         | Única área autorizada a importar `expo-sqlite`. Gerencia conexão singleton, `PRAGMA` obrigatórios, `MigrationRunner`, `SqliteUnitOfWork`, health-check (`foreign_key_check`) e rotinas de recuperação. | Conter regras de negócio específicas de UI ou conhecer componentes React.                                                |
| 6   | **Shared Components**    | `src/shared/components/`                                | Componentes visuais reutilizáveis e acessíveis (botões, cards, inputs numéricos de carga/repetições, modais de confirmação, primitivos `react-native-svg`, estados vazios/erro).                       | Regra de negócio, acesso a banco ou dependência de features específicas.                                                 |
| 7   | **Utilities**            | `src/shared/utils/`                                     | Funções puras determinísticas sem estado (UUID offline, normalização textual sem acentos, datas civis `YYYY-MM-DD`, aritmética decimal exata em centésimos, checksum/SHA-256, escape CSV RFC 4180).    | Acesso a SQLite, rede, estado global mutável ou componentes React.                                                       |

Além das 7 áreas, existe o **Composition Root (`src/bootstrap/`)**, ponto único que instancia `Database` → `Repositories` → `Application Services` e expõe apenas os serviços via provedor React para a camada `Presentation`.

---

## 3. Estrutura Modular Orientada a Funcionalidades (Árvore Alvo)

```text
app/                                    # Rotas finas Expo Router (delegam para Presentation)
  _layout.tsx
  (tabs)/
    index.tsx                           # Início / Acesso rápido a registro de treinos
    calendar.tsx                        # Calendário mensal/semanal e histórico por data
    templates.tsx                       # Modelos Salvos
    exercises.tsx                       # Catálogo de Exercícios
    analytics.tsx                       # Evolução, gráficos SVG e estimativas
    settings.tsx                        # Backup JSON/CSV e diagnósticos locais
  templates/
    create.tsx                          # Formulário de criação (12 passos)
    [id].tsx                            # Detalhe e edição de modelo
  sessions/
    active.tsx                          # Execução e Check-in
    [id].tsx                            # Histórico imutável de sessão concluída

src/
  bootstrap/                            # Composition Root (injeção de dependências)
  database/                             # [5. Database] Única camada que importa expo-sqlite
    connection/                         # Abertura, PRAGMAs (WAL, FK, busy_timeout)
    migrations/                         # Runner versionado e catálogo 0001..NNNN
    transactions/                       # SqliteUnitOfWork e interface SqlExecutor
    recovery/                           # Health-check, safety snapshot e restauração

  features/
    exercises/                          # MOD-01 — Exercícios
      domain/                           # Exercise, regras, ExerciseRepository
      application/                      # Casos de uso (criar, editar, arquivar, pesquisar)
      infrastructure/repositories/      # SqliteExerciseRepository + mapper
      presentation/                     # Telas, hooks e seletor inline

    templates/                          # MOD-02 & MOD-03 — Criação e Modelos Salvos
      domain/                           # WorkoutTemplate, TemplateExercise, TemplateSet, TemplateSetLatestReference
      application/                      # Builder, edição estrutural confirmada, duplicação, arquivamento
      infrastructure/repositories/      # Repositórios de modelo e referência mais recente
      presentation/                     # Formulário 12 passos, biblioteca, visão último executado

    sessions/                           # MOD-04, MOD-05 & MOD-06 — Registro, Execução e Check-in
      domain/                           # WorkoutSession, SessionExercise, SessionSet, reconciliação cronológica
      application/                      # Iniciar (FREE/TEMPLATE), auto-save, check-in, retificação, promover livre
      infrastructure/repositories/      # Repositórios de sessão, snapshot e queries cronológicas
      presentation/                     # Telas de abertura, execução, check-in e histórico leitura

    calendar/                           # MOD-07 — Calendário
      domain/                           # WeeklySchedule, CalendarDayOverride, agregador de dias
      application/                      # Programação semanal, descanso, consulta mensal/semanal
      infrastructure/repositories/      # SqliteWeeklyScheduleRepository, CalendarDayOverrideRepository
      presentation/                     # Visões Mensal/Semanal e painel do dia

    analytics/                          # MOD-08 — Análise de Desempenho
      domain/                           # Séries temporais, volume, PRs, deltas, Epley 1RM, tendência
      application/                      # AnalyticsService (lê apenas sessões COMPLETED)
      infrastructure/repositories/      # Consultas analíticas indexadas somente leitura
      presentation/                     # Gráficos react-native-svg e comparação de sessões

    backup/                             # MOD-09 — Backup e Portabilidade
      domain/                           # Envelope JSON, validação de integridade, deduplicação, CSV RFC 4180
      application/                      # Exportação JSON/CSV, prévia e importação atômica
      infrastructure/repositories/      # Dump/restore transacional e BackupAuditLogRepository
      presentation/                     # Tela de backup, prévia de duplicações e confirmações

  shared/
    domain/                             # Result<T, E>, DomainError, IDs, LoadUnit, tipos temporais
    components/                         # [6. Shared Components] Primitivos acessíveis e SVG base
    utils/                              # [7. Utilities] Funções puras determinísticas
```

---

## 4. Matriz de Dependências Permitidas

| Origem \ Destino        | `Presentation` | `Application` |      `Domain`      |  `Repositories`  |      `Database`      | `Shared Components` | `Utilities` | `Bootstrap` |
| :---------------------- | :------------: | :-----------: | :----------------: | :--------------: | :------------------: | :-----------------: | :---------: | :---------: |
| **`Presentation`**      |       ✅       |      ✅       |  ✅ (tipos/erros)  |        ❌        |          ❌          |         ✅          |     ✅      |     ❌      |
| **`Application`**       |       ❌       |      ✅       |         ✅         | ❌ (só contrato) | ❌ (só `UnitOfWork`) |         ❌          |     ✅      |     ❌      |
| **`Domain`**            |       ❌       |      ❌       |         ✅         |        ❌        |          ❌          |         ❌          | ✅ (puras)  |     ❌      |
| **`Repositories`**      |       ❌       |      ❌       |         ✅         |        ✅        |  ✅ (`SqlExecutor`)  |         ❌          |     ✅      |     ❌      |
| **`Database`**          |       ❌       |      ❌       |         ❌         |        ❌        |          ✅          |         ❌          |     ✅      |     ❌      |
| **`Shared Components`** |       ❌       |      ❌       | ✅ (tipos simples) |        ❌        |          ❌          |         ✅          |     ✅      |     ❌      |
| **`Utilities`**         |       ❌       |      ❌       |         ❌         |        ❌        |          ❌          |         ❌          |     ✅      |     ❌      |
| **`Bootstrap`**         | ✅ (provider)  |      ✅       |         ✅         |        ✅        |          ✅          |         ❌          |     ✅      |     ✅      |

> **Fiscalização automatizada (Portão 2 do Harness):** ao iniciar a codificação em missões futuras, regras ESLint (`no-restricted-imports` / `boundaries`) bloquearão automaticamente violações desta matriz.

---

## 5. Modelo Conceitual de Entidades e Responsabilidades

### 5.1 As 9 Entidades Nucleares Obrigatórias

| Entidade                         | Tabela SQLite                    | Responsabilidade                                                                                                                                                                                                                                    | Relacionamentos Principais                                                                                        |
| :------------------------------- | :------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------- |
| **`Exercise`**                   | `exercises`                      | Movimento individual do catálogo aberto do usuário (nome, grupo muscular, equipamento, modalidade de carga, unidade padrão, status ativo/arquivado).                                                                                                | `1:N` com `WorkoutTemplateExercise`; `1:N` com `SessionExercise`.                                                 |
| **`WorkoutTemplate`**            | `workout_templates`              | Ficha reutilizável criada pelo usuário (título, **versão estrutural**, timestamps, estado `DRAFT`/`ACTIVE`/`ARCHIVED` e origem opcional quando promovida de treino livre).                                                                          | `1:N` com `WorkoutTemplateExercise`; `0..1:N` com `WorkoutSession`; `1:N` com `WeeklySchedule`.                   |
| **`WorkoutTemplateExercise`**    | `workout_template_exercises`     | Exercício dentro de um modelo, com **ID estável**, vínculo ao modelo e ao exercício original, **fotografia histórica** (nome/metadados) e ordem de exibição.                                                                                        | `N:1` com `WorkoutTemplate`; `N:1` com `Exercise`; `1:N` com `WorkoutTemplateSet`.                                |
| **`WorkoutTemplateSet`**         | `workout_template_sets`          | Série configurada dentro de um exercício do modelo, com **ID estável**, ordem, **carga inicial** (`initial_load`) e **repetições iniciais** (`initial_reps`) — prescrição original preservada.                                                      | `N:1` com `WorkoutTemplateExercise`; `1:0..1` com `TemplateSetLatestReference`; `0..1:N` com `SessionSet`.        |
| **`TemplateSetLatestReference`** | `template_set_latest_references` | **Último resultado executado** de uma série do modelo, armazenado **separadamente** da prescrição inicial: `latest_load`, `latest_reps`, `execution_date`, `source_session_id` e `source_session_set_id`.                                           | `1:1` com `WorkoutTemplateSet`; `N:1` com `WorkoutSession`; `N:1` com `SessionSet`.                               |
| **`WeeklySchedule`**             | `weekly_schedules`               | Planejamento semanal recorrente (dia da semana `0..6`, tipo `WORKOUT` ou `REST`, modelo associado quando `WORKOUT`, ordem e ativação).                                                                                                              | `N:0..1` com `WorkoutTemplate`.                                                                                   |
| **`WorkoutSession`**             | `workout_sessions`               | Execução em data/horário específicos, status (`IN_PROGRESS`, `COMPLETED`, `INTERRUPTED`), tipo de criação (`FREE` ou `TEMPLATE_BASED`), modelo/versão de origem e **nome fotografado do treino**.                                                   | `N:0..1` com `WorkoutTemplate`; `1:N` com `SessionExercise`.                                                      |
| **`SessionExercise`**            | `session_exercises`              | Fotografia do exercício na sessão (exercício original, nome/metadados fotografados no momento da sessão, ordem e referência opcional ao `WorkoutTemplateExercise`).                                                                                 | `N:1` com `WorkoutSession`; `N:1` com `Exercise`; `N:0..1` com `WorkoutTemplateExercise`; `1:N` com `SessionSet`. |
| **`SessionSet`**                 | `session_sets`                   | Série da sessão com número, **planejado** (`planned_load`, `planned_reps`, `planned_source`), **executado** (`executed_load`, `executed_reps`), ID opcional da série de origem do modelo e estado de conclusão (`PENDING`, `COMPLETED`, `SKIPPED`). | `N:1` com `SessionExercise`; `N:0..1` com `WorkoutTemplateSet`.                                                   |

### 5.2 Entidades Complementares de Infraestrutura e Calendário

| Entidade                  | Tabela SQLite            | Responsabilidade                                                                                                                                                        |
| :------------------------ | :----------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`CalendarDayOverride`** | `calendar_day_overrides` | Exceções e agendamentos em data civil específica (`YYYY-MM-DD`): treino programado avulso ou dia de descanso pontual (complementa `WeeklySchedule` sem poluir sessões). |
| **`SchemaMigration`**     | `schema_migrations`      | Controle auditável das migrações SQL aplicadas (versão, nome, checksum SHA-256, data e duração).                                                                        |
| **`BackupAuditLog`**      | `backup_audit_logs`      | Registro local de exportações/importações (JSON/CSV), status, hash de integridade e código de erro quando rejeitado ou revertido.                                       |

---

## 6. Padrões Arquiteturais Transversais

### 6.1 Injeção de Dependências (Composition Root)

- `src/bootstrap/` cria uma única instância do banco SQLite, executa migrações e health-check na inicialização, constrói repositórios e serviços e injeta os serviços na árvore React via Contexto.
- Testes unitários e de integração substituem facilmente repositórios por fakes/in-memory ou SQLite temporário em memória sem acoplar telas.

### 6.2 Tratamento de Erros Tipados

- Operações de domínio e aplicação retornam resultados estruturados (`Result<T, DomainError>`) usando os códigos padronizados em [BUSINESS_RULES.md](./BUSINESS_RULES.md) (`ERR-VAL-*`, `ERR-DOM-*`, `ERR-INT-*`, `ERR-BKP-*`).
- Erros de infraestrutura SQLite são capturados na camada `Database`/`Repositories`, nunca vazando stack traces crus para a UI.

### 6.3 Precisão Numérica e Temporal

- **Cargas:** armazenadas em `REAL` no SQLite com validação `>= 0` e normalização para até 2 casas decimais (`Math.round(valor * 100) / 100`). Cálculos de volume, delta e 1RM operam com inteiros escalados (centésimos) em `Utilities` para evitar artefatos de ponto flutuante (ex.: `0.1 + 0.2`).
- **Datas e Horários:**
  - `session_date` / `execution_date` / `calendar_date`: string civil local **`YYYY-MM-DD`** (evita troca de dia por UTC).
  - `local_start_time`: string **`HH:MM:SS`** no fuso local no momento do treino.
  - `started_at`, `completed_at`, `created_at`, `updated_at`, `deleted_at`: timestamps **ISO-8601 UTC**.
  - `timezone_offset_minutes`: offset local em minutos registrado junto à sessão para rastreabilidade histórica.

### 6.4 Estratégia de Referências e Promoção de Treino Livre

- A separação física entre `workout_template_sets` (prescrição inicial) e `template_set_latest_references` (último executado) garante que a referência mais recente **jamais** apague a configuração original.
- Alterar a estrutura de um modelo (quantidade ou ordem de exercícios/séries) exige confirmação explícita e incrementa `structural_version`. Séries extras adicionadas na execução não alteram o modelo.
- Salvar um treino livre (`FREE`) como modelo cria um novo `WorkoutTemplate` usando os resultados executados como `initial_load` / `initial_reps`, preservando a sessão livre original completamente intacta.
- O algoritmo determinístico completo encontra-se em [TRANSACTIONAL_OPERATIONS.md](./TRANSACTIONAL_OPERATIONS.md).
