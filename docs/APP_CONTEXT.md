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

| Conceito | Definição Oficial | Regras Essenciais |
| :--- | :--- | :--- |
| **Exercício** | Movimento individual de musculação cadastrado no aplicativo. | Pode ser reutilizado em múltiplos modelos e sessões. Seu vínculo histórico nunca é perdido mesmo que o catálogo mude. |
| **Modelo de Treino** | Ficha reutilizável criada pelo usuário, contendo título, lista ordenada de exercícios e configuração individual de séries, repetições e cargas. | Representa uma **intenção/planejamento**. Não armazena resultados históricos concluídos. Alterá-lo nunca altera sessões antigas. |
| **Sessão** | Execução concreta de um treino em uma data específica. | Pode ser iniciada a partir de um **Modelo de Treino** ou **do zero**. Durante a execução, permite alterar livremente cargas, repetições e séries sem afetar o histórico passado nem o modelo original até o check-in. |
| **Histórico** | Conjunto de todas as sessões concluídas e resultados efetivamente executados, preservados ao longo do tempo. | É **imutável** (append-only por natureza). Nenhum registro histórico pode ser sobrescrito por edições de modelo ou novas sessões. |
| **Referência Mais Recente** | Últimos resultados efetivamente executados de cada série de um modelo. | Usada exclusivamente para **pré-preencher automaticamente** a próxima utilização daquele modelo. Atualiza-se apenas no **Check-in** de uma sessão vinculada ao modelo. |
| **Check-in** | Ato formal de conclusão de uma sessão de treino. | Operação **atômica** que consolida a sessão no Histórico, registra a atividade no Calendário e, se houver modelo vinculado, atualiza a Referência Mais Recente desse modelo. |

### Conceitos Complementares
- **Calendário de Treinos**: visão temporal (inspirada no GymRats) que permite organizar modelos nos dias desejados e visualizar dias com check-ins realizados.
- **Análise de Desempenho**: cálculos determinísticos e locais (sem IA paga e sem rede) sobre o Histórico, como progressão de carga, volume total, recordes pessoais (PRs), frequência e consistência.
- **Backup Local**: arquivo estruturado e versionado contendo o estado completo do diário para exportação e importação com validação de integridade.

---

## 4. Stack Tecnológica Definida

Versão estável do Expo SDK oficialmente verificada em **21/12/2026**: **Expo SDK 58** (`expo@^58.0.0`, SDK 59 ainda em beta público).

| Camada / Necessidade | Tecnologia Oficial | Observações |
| :--- | :--- | :--- |
| Framework Mobile | **React Native** (`0.88` via Expo SDK 58) | Multiplataforma iOS e Android. |
| Linguagem | **TypeScript** (`strict: true`) | Tipagem estrita obrigatória; uso de `any` proibido. |
| Plataforma | **Expo SDK 58 estável** (`expo@^58.0.0`, React `19.3.0`, Node `>=22.13.x`) | Caso a especificação seja revisada no futuro, revalidar a versão estável oficial antes de atualizar. |
| Roteamento | **Expo Router** | Navegação declarativa baseada em arquivos em `app/`. |
| Persistência Local | **SQLite** via `expo-sqlite` | Banco relacional embarcado, transações ACID e migrações versionadas. |
| Gráficos | **React Native SVG** (`react-native-svg`) | Renderização vetorial nativa 100% offline e gratuita. |
| Testes Automatizados | **Jest** + **React Native Testing Library** | Testes unitários, de domínio, serviços, repositórios/integridade e interface. |
| Versionamento | **Git** | Commits organizados por missão na branch `main`. |

---

## 5. Arquitetura em Camadas

O projeto adota separação estrita em **quatro camadas**, com direção de dependência controlada:

```text
app/  +  src/ui/          -> Interface (Expo Router, telas, componentes visuais, gráficos SVG)
         │
         ▼
src/services/             -> Serviços / Casos de Uso (orquestração, transações, analytics, backup)
         │
         ▼
src/domain/               -> Domínio (entidades, value objects, regras, validações, contratos de repositório)
         ▲
         │ (implementa contratos)
src/persistence/          -> Persistência (expo-sqlite, migrations SQL, mapeadores, repositórios concretos)
```

### Responsabilidades por Camada

1. **Interface (`app/` e `src/ui/`)**
   - Rotas do Expo Router, telas, formulários, componentes reutilizáveis e visualização gráfica com `react-native-svg`.
   - **Proibido**: conter regras de negócio, executar SQL, importar `expo-sqlite` ou calcular métricas de progressão dentro de componentes.

2. **Domínio (`src/domain/`)**
   - Entidades de negócio, tipos/Value Objects (ex.: carga, repetições, data local `YYYY-MM-DD`), validações puras, motores de cálculo de evolução/PR/volume e **interfaces (contratos) de repositórios**.
   - **Proibido**: depender de React, React Native, Expo, `expo-sqlite` ou qualquer biblioteca de UI. Deve ser TypeScript puro e facilmente testável.

3. **Serviços / Casos de Uso (`src/services/`)**
   - Orquestra operações entre domínio e contratos de repositório.
   - Controla fronteiras transacionais (ex.: concluir sessão/check-in e atualizar a Referência Mais Recente de forma atômica; gerar snapshot da sessão; exportar e importar backup; montar séries de dados para gráficos e calendário).
   - **Proibido**: conter componentes visuais ou SQL inline.

4. **Persistência (`src/persistence/`)**
   - Única camada autorizada a importar e usar `expo-sqlite`.
   - Responsável por inicialização da conexão, `PRAGMA foreign_keys = ON`, sistema de migrações SQL versionadas, mapeadores linha <-> domínio e implementações concretas dos repositórios.
   - **Proibido**: conter regras de negócio de interface ou acoplar-se ao Expo Router.

---

## 6. Invariantes Inegociáveis de Dados

1. **Imutabilidade do Histórico**: nenhuma sessão concluída (com check-in) pode ter seus dados executados sobrescritos por operações futuras.
2. **Isolamento de Modelos**: nenhuma alteração ou exclusão de um Modelo de Treino pode modificar sessões antigas. Ao criar/concluir uma sessão, ela preserva snapshots próprios dos exercícios, nomes, ordem e séries executadas (mantendo apenas vínculo referencial opcional ao modelo de origem).
3. **Separação Planejado vs. Executado**: dados configurados no modelo ou pré-preenchidos a partir da Referência Mais Recente são **planejados/sugeridos**; somente os dados efetivamente confirmados na execução e consolidados no Check-in são **executados**. Os dois conceitos nunca podem compartilhar o mesmo campo ambíguo nem ser misturados em relatórios de evolução.
4. **Atualização Controlada da Referência Mais Recente**: as referências de um modelo só são atualizadas automaticamente no momento atômico do **Check-in** de uma sessão baseada naquele modelo. Rascunhos ou sessões abandonadas não atualizam referências.
5. **Distinção Temporal**: usar data civil local (`YYYY-MM-DD`) para organização do calendário e agrupamento de treinos do dia, e timestamps ISO-8601 UTC para auditoria técnica (`createdAt`, `completedAt`).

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

| Módulo | Nome | Resumo Funcional e Refinamentos de Domínio | Spec SDD |
| :--- | :--- | :--- | :--- |
| `MOD-01` | Exercícios | Catálogo aberto (sem lista fechada obrigatória), grupo muscular e equipamento sugeridos/livres, 5 modalidades de carga, unidade padrão (`kg`/`lb`), edição, arquivamento lógico, pesquisa e cadastro inline. | [001](./specs/001-modulo-exercicios.md) |
| `MOD-02` | Criação de Modelos | Formulário obrigatório de 12 passos, lista numerada/ordenável de exercícios e séries individuais (repetições inteiras `>= 1`, cargas decimais `>= 0`, unidade identificável), quantidades heterogêneas e rascunho seguro (`DRAFT` → `ACTIVE`). | [002](./specs/002-modulo-criacao-modelos.md) |
| `MOD-03` | Modelos Salvos | Biblioteca (`Ativos`, `Rascunhos`, `Arquivados`), pesquisa por título/exercício, edição isolada do histórico, duplicação limpa, arquivamento, reutilização e visualização dos últimos resultados executados separados dos planejados. | [003](./specs/003-modulo-modelos-salvos.md) |
| `MOD-04` | Registro de Treinos | Duas entradas obrigatórias: **Opção A `Adicionar novo treino`** (do zero, `sourceTemplateId = null`) e **Opção B `Adicionar treino`** (a partir de modelo ativo, pré-preenchido pela `Referência Mais Recente` ou pelo planejado), com proteção contra sessão `IN_PROGRESS` aberta. | [004](./specs/004-modulo-registro-treinos.md) |
| `MOD-05` | Execução | Edição livre durante a sessão (carga, repetições, quantidade/ordem de séries e exercícios), marcação explícita de séries concluídas, observações e `auto-save` local contínuo sem contaminar histórico ou gráficos. | [005](./specs/005-modulo-execucao-sessao.md) |
| `MOD-06` | Check-in | Conclusão atômica (`COMPLETED`) registrando data civil local, horário, snapshot de exercícios, séries executadas, cargas, repetições e modelo de origem; tratamento explícito de séries pendentes e atualização automática da `Referência Mais Recente` apenas para check-ins não retroativos. | [006](./specs/006-modulo-checkin.md) |
| `MOD-07` | Calendário | Visões mensal e semanal, treinos programados (data única ou recorrência), treinos realizados, dias de descanso (com convivência segura caso haja check-in) e acesso direto ao histórico imutável por data. | [007](./specs/007-modulo-calendario.md) |
| `MOD-08` | Análise | Evolução por exercício, gráficos vetoriais `react-native-svg` (cargas, repetições e volume — com destaque em reps para peso corporal), comparação entre sessões, PRs e estimativa determinística de progressão (1RM Epley para `1..12 reps`). | [008](./specs/008-modulo-analise-desempenho.md) |
| `MOD-09` | Backup | Exportação completa lossless em **JSON** versionado (com hash e contagens), exportação analítica em **CSV** (RFC 4180 + anti-CSV Injection), importação JSON validada em memória, deduplicação (`Mesclar sem duplicar`) e transação atômica com rollback total. | [009](./specs/009-modulo-backup.md) |

---

## 9. Mapa de Documentos Essenciais

| Documento | Finalidade |
| :--- | :--- |
| [AGENTS.md](../AGENTS.md) | Contrato obrigatório de leitura, regras e skills para todo agente. |
| [PROJECT_STATUS.md](../PROJECT_STATUS.md) | Estado atual, missão vigente, entregáveis concluídos e próximos passos. |
| [PRODUCT_SPEC.md](./PRODUCT_SPEC.md) | Requisitos macro (`RF-01` a `RF-18`), regras transversais e RNFs. |
| [REQUIREMENTS.md](./REQUIREMENTS.md) | Requisitos funcionais granulares dos 9 módulos (`REQ-*`) e `RNF-01..08`. |
| [BUSINESS_RULES.md](./BUSINESS_RULES.md) | Invariantes globais, regras por módulo (`RN-M01..09`), casos extremos e códigos de erro (`ERR-*`). |
| [USER_STORIES.md](./USER_STORIES.md) | 35 Histórias de Usuário cobrindo os 9 módulos. |
| [USER_FLOWS.md](./USER_FLOWS.md) | 14 Fluxos de Usuário completos com critérios Given/When/Then. |
| [ACCEPTANCE_CRITERIA.md](./ACCEPTANCE_CRITERIA.md) | Catálogo mestre de 59 Critérios de Aceitação (`Dado/Quando/Então`). |
| [TRACEABILITY_MATRIX.md](./TRACEABILITY_MATRIX.md) | Matriz bidirecional ligando Módulos, Specs, `RF`, `REQ`, `US`, `RN`, `FL` e `CA`. |
| [decisions/README.md](./decisions/README.md) | Índice e histórico de Decisões Arquiteturais (ADRs). |
| [specs/README.md](./specs/README.md) | Índice das 9 especificações SDD individuais (`001` a `009`). |
| [CHANGELOG.md](../CHANGELOG.md) | Registro cronológico de entregas por missão. |
