# NAVIGATION_FLOWS.md — Arquitetura de Navegação (Expo Router)

> **Missão:** Missão 011 — Navegação nativa por abas (`Tabs`) + pilha (`Stack`).

## 1. Estrutura de Rotas (`src/app/`)

### Abas Principais (`src/app/(tabs)/_layout.tsx`)

| Aba        | Rota        | Título         | Ícone SVG  | Tela                    |
| :--------- | :---------- | :------------- | :--------- | :---------------------- |
| `index`    | `/`         | **Início**     | `home`     | `DashboardScreen`       |
| `calendar` | `/calendar` | **Calendário** | `calendar` | `CalendarScreen`        |
| `workouts` | `/workouts` | **Treinos**    | `dumbbell` | `WorkoutsHubScreen`     |
| `history`  | `/history`  | **Histórico**  | `history`  | `SessionsHistoryScreen` |
| `settings` | `/settings` | **Perfil**     | `settings` | `SettingsScreen`        |

### Rotas Secundárias em Pilha (`Stack`)

- `/exercises` — Catálogo de Exercícios (com atalho `Evolução` para `/analytics/[exerciseId]`)
- `/templates` — Biblioteca de Modelos
- `/templates/create` — Formulário de Criação de Modelo (4 etapas)
- `/templates/[id]` — Detalhes do Modelo + Referências
- `/templates/[id]/edit` — Edição Versionada do Modelo
- `/sessions` — Histórico completo (acesso direto em pilha)
- `/sessions/start` — Início de Sessão (`?date=...&flow=free|template&suggestedTemplateIds=...`)
- `/sessions/[id]` — Execução Ativa (`IN_PROGRESS`) ou Detalhes/Retificação (`COMPLETED`/`INTERRUPTED`)
- `/calendar/schedule` — Programação Semanal
- `/analytics` — Índice de Análise de Desempenho
- `/analytics/[exerciseId]` — Página Individual (PRs, Gráficos SVG, Progressão)
- `/backup` — Exportação e Restauração JSON/CSV

## 2. Diagrama de Fluxos Principais

```mermaid
flowchart TD
  Tabs["Abas Nativas (Expo Router Tabs)"]
  Tabs --> Home["Início (Dashboard)"]
  Tabs --> Cal["Calendário (Mensal/Semanal)"]
  Tabs --> Work["Treinos (Hub)"]
  Tabs --> Hist["Histórico"]
  Tabs --> Prof["Perfil / Configurações"]

  Home --> Start["/sessions/start"]
  Home --> Active["/sessions/[id]"]
  Home --> AnIdx["/analytics"]
  Cal --> Sched["/calendar/schedule"]
  Cal --> Start
  Cal --> Active
  Work --> Start
  Work --> TplCreate["/templates/create"]
  Work --> TplLib["/templates"]
  Work --> Ex["/exercises"]
  TplLib --> TplDet["/templates/[id]"]
  TplDet --> TplEdit["/templates/[id]/edit"]
  TplDet --> Start
  Hist --> Active
  Hist --> AnIdx
  Ex --> AnDet["/analytics/[exerciseId]"]
  AnIdx --> AnDet
  Prof --> Backup["/backup"]
  Prof --> Ex
  Prof --> TplLib
  Prof --> Sched
  Prof --> AnIdx
```

## 3. Garantias de Navegação

- **Voltar/Avançar nativo:** todas as rotas de pilha recebem `onBack={() => router.back()}`.
- **Troca entre abas:** usa `router.navigate(...)` para evitar empilhar abas duplicadas.
- **Preservação de estado no formulário de treino:** o `TemplateBuilderScreen` mantém rascunho completo em estado único ao alternar entre Título, Exercícios, Configuração de Séries e Resumo.
- **Recuperação de erros:** `RouteErrorBoundary` e `GlobalErrorBoundary` protegem a navegação raiz.
