# AcadMarjor

Aplicativo multiplataforma (iOS e Android) de **registro, organização e análise de treinos de musculação**, construído com foco em **confiabilidade histórica, operação 100% offline e custo zero**.

> **Status Atual:** Missão 001 concluída — fundação arquitetural, documentação persistente, ADRs, regras e skills configuradas. Nenhuma tela, banco de dados ou funcionalidade foi implementada ainda.

---

## Identidade do Produto

O **AcadMarjor** é um **diário pessoal de musculação**, inspirado na experiência de **calendário, atividades e check-ins do GymRats**, com foco central no **registro detalhado série a série** e na **análise de evolução dos exercícios**.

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

## Arquitetura em Camadas

```text
app/ + src/ui/     -> Interface (telas, formulários, navegação, gráficos SVG)
       │
       ▼
src/services/      -> Serviços / Casos de uso (orquestração, transações, analytics, backup)
       │
       ▼
src/domain/        -> Domínio (entidades, regras puras, validações, contratos de repositório)
       ▲
       │
src/persistence/   -> Persistência (expo-sqlite, migrations SQL, repositórios)
```

Invariantes obrigatórias:
- Nenhum histórico pode ser sobrescrito.
- Nenhuma alteração de modelo pode alterar sessões antigas.
- Nenhum resultado planejado pode ser confundido com resultado executado.

---

## Metodologia

- **Spec-Driven Development (SDD)** — toda funcionalidade nasce de especificação, requisitos, regras de negócio, critérios de aceitação e testes em `docs/specs/`.
- **Harness Engineering** — verificação obrigatória de formatação, lint, tipagem, testes, integridade de dados e compatibilidade mobile.
- **Desenvolvimento Incremental por Missões** — entregas pequenas, rastreáveis e sem antecipação de escopo.

---

## Mapa da Documentação

| Caminho | Descrição |
| :--- | :--- |
| [AGENTS.md](./AGENTS.md) | Contrato obrigatório de leitura e conduta para agentes. |
| [PROJECT_STATUS.md](./PROJECT_STATUS.md) | Estado atual, entregas concluídas e próxima missão esperada. |
| [CHANGELOG.md](./CHANGELOG.md) | Histórico cronológico de entregas por missão. |
| [docs/APP_CONTEXT.md](./docs/APP_CONTEXT.md) | Contexto funcional e técnico completo do projeto. |
| [docs/PRODUCT_SPEC.md](./docs/PRODUCT_SPEC.md) | Requisitos funcionais (`RF-01` a `RF-18`), regras de negócio e RNFs. |
| [docs/decisions/README.md](./docs/decisions/README.md) | Decisões Arquiteturais (ADRs `0001` a `0005`). |
| [docs/specs/README.md](./docs/specs/README.md) | Padrão das especificações SDD por funcionalidade. |
| [.agents/rules/](./.agents/rules/) | Regras sempre ativas de contexto, custo zero, arquitetura, SDD e Harness. |
| [.agents/skills/sdd/SKILL.md](./.agents/skills/sdd/SKILL.md) | Skill de Spec-Driven Development (SDD). |
| [.agents/skills/harness/SKILL.md](./.agents/skills/harness/SKILL.md) | Skill dos 6 portões do Harness Engineering. |
| [.agents/skills/expo-mobile/SKILL.md](./.agents/skills/expo-mobile/SKILL.md) | Skill de padrões React Native / Expo SDK 58 / SQLite / SVG. |
