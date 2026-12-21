---
description: Contrato principal de governança, leitura obrigatória e execução para agentes no projeto AcadMarjor.
---

# AGENTS.md — Contrato Operacional do AcadMarjor

> **LEITURA OBRIGATÓRIA.** Todo agente que atuar neste repositório **DEVE** cumprir o protocolo abaixo antes de planejar, especificar, criar ou editar qualquer arquivo.

## 1. Sequência Obrigatória de Leitura Pré-Trabalho

Antes de iniciar qualquer missão ou alteração, leia nesta ordem:

1. `PROJECT_STATUS.md` — estado atual, missão concluída/ativa e restrições vigentes.
2. `docs/APP_CONTEXT.md` — identidade do produto, linguagem ubíqua, stack, arquitetura e invariantes de dados.
3. `docs/PRODUCT_SPEC.md` — requisitos funcionais (`RF-01` a `RF-18`), regras de negócio e requisitos não-funcionais.
4. `docs/decisions/README.md` — índice de ADRs (leia os ADRs relevantes à tarefa).
5. `docs/ARCHITECTURE.md` e `docs/DATABASE_SCHEMA.md` — arquitetura modular, entidades, DDL e transações.
6. `docs/REQUIREMENTS.md`, `docs/BUSINESS_RULES.md`, `docs/ACCEPTANCE_CRITERIA.md` e a spec correspondente em `docs/specs/<NNN>-<slug>.md` (ao trabalhar em qualquer módulo ou funcionalidade).

> Nunca presuma o estado do repositório nem antecipe decisões sem ler os documentos acima.

## 2. Ativação Obrigatória de Skills

Consulte a skill correspondente antes de executar a atividade:

- **Criar ou revisar especificações SDD / iniciar nova funcionalidade:** leia `.agents/skills/sdd/SKILL.md`.
- **Projetar, criar ou alterar código React Native / Expo / SQLite / SVG / testes RNTL:** leia `.agents/skills/expo-mobile/SKILL.md`.
- **Validar alterações, configurar checks ou concluir missão com código:** leia `.agents/skills/harness/SKILL.md`.

## 3. Regras Invioláveis

1. **Custo Zero:** proibido adicionar serviços pagos, assinaturas, APIs comerciais, provedores de IA tarifados ou infraestrutura obrigatória em nuvem.
2. **100% Offline-First:** o funcionamento principal não pode depender de internet.
3. **Identidade do Produto:** o AcadMarjor é um diário pessoal de musculação (inspirado no calendário e check-ins do GymRats com foco na evolução dos exercícios). **Não** é um gerador automático de fichas.
4. **Disciplina de Missão:** execute estritamente o escopo da missão atual. Não antecipe telas, banco de dados, dependências ou funcionalidades de missões futuras.
5. **Arquitetura Modular (7 áreas):** `Presentation` → `Application Services` → `Domain` ← `Repositories` → `Database` (`expo-sqlite`), apoiadas por `Shared Components` e `Utilities` (`ADR-0003`, `ADR-0006`). Componentes visuais nunca executam SQL nem acessam `expo-sqlite`; regras de negócio ficam no Domínio.
6. **Imutabilidade e Integridade:** nenhum histórico pode ser sobrescrito; nenhuma edição de modelo pode alterar sessões antigas; resultados planejados/sugeridos nunca podem ser confundidos com resultados executados; a Referência Mais Recente só atualiza no Check-in.
7. **Stack Oficial:** React Native, TypeScript `strict` (zero `any`), Expo SDK 58 estável (ou versão estável oficialmente verificada em revisão futura), Expo Router, `expo-sqlite`, `react-native-svg`, Jest, React Native Testing Library e Git.
8. **Idioma:** toda documentação, mensagens de status, especificações e respostas ao usuário devem ser em **Português (pt-BR)**.

## 4. Protocolo de Encerramento de Missão

Antes de declarar uma missão concluída:

1. Execute todas as verificações aplicáveis do Harness (documental em missões só de docs; completo em missões com código).
2. Atualize `PROJECT_STATUS.md` com o novo estado, entregáveis e próxima missão esperada.
3. Atualize `CHANGELOG.md` registrando o que foi adicionado/alterado na missão.
4. Registre o estado limpo no Git (commit objetivo quando autorizado/previsto pela missão).
5. Apresente resumo claro dos arquivos criados/alterados, regras, decisões e verificações executadas.
