# ADR-0003: Arquitetura em Camadas e Repositórios Isolando SQLite

- **Status:** Aceito
- **Data:** 2026-12-21

## Contexto

Aplicativos de registro de treino tendem a degradar rapidamente quando componentes visuais acumulam queries SQL, cálculos de volume/PR e regras de atualização de histórico. Isso dificulta testes automatizados, eleva o risco de corrupção de dados e acopla regras de negócio ao framework de interface.

## Decisão

Estruturar o código (quando a fase de implementação começar) em quatro camadas com fronteiras rígidas:

1. **Interface (`app/` e `src/ui/`):** rotas Expo Router, telas, formulários, componentes e gráficos SVG. Sem regras de negócio e sem acesso ao SQLite.
2. **Domínio (`src/domain/`):** entidades, value objects, validações, cálculos puros de desempenho e interfaces (contratos) de repositório. TypeScript puro, sem dependências de React, Expo ou SQLite.
3. **Serviços / Casos de Uso (`src/services/`):** orquestração de fluxos, transações atômicas (ex.: Check-in, backup), preparação de dados para calendário e gráficos.
4. **Persistência (`src/persistence/`):** conexão `expo-sqlite`, migrações SQL versionadas, mapeadores linha <-> domínio e implementações concretas dos repositórios.

A regra de dependência é unidirecional em direção ao domínio: `UI -> Serviços -> Domínio <- Persistência`.

## Consequências

- **Positivas:** regras de negócio e análises testáveis instantaneamente em Jest sem renderização mobile; troca ou evolução do schema SQLite confinada à camada de persistência; menor risco de regressão visual afetar integridade dos dados.
- **Compromissos:** maior disciplina inicial na criação de contratos e mapeadores entre domínio e SQLite, compensada por clareza estrutural e facilidade de manutenção.
