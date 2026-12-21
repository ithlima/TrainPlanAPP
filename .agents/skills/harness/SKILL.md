---
name: harness
description: >-
  Define como configurar, executar e auditar os 6 portões do Harness Engineering do AcadMarjor (formatação, lint, tipagem, testes, integridade de dados e compatibilidade mobile). Use sempre antes de concluir uma missão ou validar alterações no código e na documentação.
---

# Skill: Harness Engineering — AcadMarjor

## Quando Usar

Ative esta skill para:

- Validar qualquer entrega antes de encerrar uma missão.
- Configurar os scripts de verificação quando o projeto Expo for inicializado (Missões futuras).
- Diagnosticar falhas de qualidade, tipagem, integridade SQLite ou compatibilidade mobile.

## Os 6 Portões Obrigatórios

Toda implementação deve passar integralmente pelos seis portões abaixo:

### Comando Mestre

- `npm run validate`: executa `format:check` → `lint` → `typecheck` → `test:ci` → `doctor`.
- Comandos individuais: `npm run format`, `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:ci`, `npm run test:unit`, `npm run test:integration`, `npm run doctor`.

### 1. Formatação

- **Objetivo:** estilo consistente em todo o repositório.
- **Verificação:** `npm run format:check` (Prettier).
- **Regra:** não misturar formatação não relacionada com a missão atual.

### 2. Lint e Fronteiras de Camadas

- **Objetivo:** prevenir bugs, código morto e violações arquiteturais.
- **Verificação:** `npm run lint` (ESLint v9 Flat Config com `eslint-config-expo/flat`).
- **Regras obrigatórias de fronteira:**
  - `src/**/*.{ts,tsx}` (exceto `src/database/`): proibido importar `expo-sqlite`.
  - `src/domain/` e `src/utils/`: **não** importam `react`, `react-native`, `expo`, `expo-router`, `expo-sqlite` ou `react-native-svg`.
  - `src/app/`, `src/components/` e `src/hooks/`: **não** importam `src/database` nem `src/repositories` diretamente.
  - Proibição de `any`, `@ts-ignore` e supressões injustificadas.

### 3. Tipagem Estrita

- **Objetivo:** segurança estática total em TypeScript.
- **Verificação:** `npm run typecheck` (`tsc --noEmit` com `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true`).
- **Regra:** zero erros de tipo; sem casts inseguros para mascarar contratos quebrados.

### 4. Testes Automatizados

- **Objetivo:** validar regras de negócio, fluxos de serviço e interface.
- **Verificação:** `npm run test:unit`, `npm run test:integration` e `npm run test:ci` (Jest 30 + `jest-expo` + React Native Testing Library v14).
- **Cobertura esperada:**
  - Testes unitários puros em `tests/unit/` para domínio, utilitários e serviços.
  - Testes de integração/UI em `tests/integration/` com RNTL.

### 5. Integridade dos Dados

- **Objetivo:** comprovar tecnicamente as invariantes de `ADR-0004`.
- **Verificação obrigatória em suíte automatizada de persistência/serviços:**
  - `PRAGMA foreign_keys = ON` ativo na conexão SQLite.
  - Migrações SQL executam de forma limpa e idempotente em banco novo e em upgrade.
  - **Não-sobrescrita do histórico:** concluir nova sessão nunca modifica sessões antigas.
  - **Blindagem de modelo:** editar ou remover um modelo nunca altera sessões já concluídas.
  - **Planejado ≠ Executado:** valores do modelo e da Referência Mais Recente nunca aparecem como executados em relatórios ou gráficos sem Check-in.
  - **Atomicidade do Check-in:** falha simulada durante a transação reverte sessão, histórico e Referência Mais Recente (zero estado parcial).
  - **Backup seguro:** importação de arquivo inválido/corrompido falha sem alterar os dados existentes; ciclo export -> import preserva todos os registros.

### 6. Compatibilidade Mobile

- **Objetivo:** garantir execução confiável em iOS e Android no Expo SDK 58.
- **Verificações (quando o app existir):**
  - `npx expo install --check` (dependências alinhadas ao SDK 58 estável).
  - `npx expo-doctor` (diagnóstico de configuração, compatibilidade e plugins).
  - Ausência de APIs exclusivas da web ou de Node.js em código runtime do app.
  - Garantia de funcionamento **100% offline** (nenhuma chamada de rede necessária nos fluxos principais).
  - Compatibilidade com motor **Hermes** e `react-native-svg`.

## Harness Documental (Missões sem Código)

Em missões exclusivamente documentais (como a Missão 001), valide:

- Existência e não-vacuidade de todos os arquivos exigidos.
- Regras em `AGENTS.md` e `.agents/rules/*.md` abaixo de 24.000 bytes.
- Frontmatter YAML válido (`name` e `description`) em todas as `SKILL.md`.
- Ausência de arquivos fora do escopo da missão.
- Estado limpo e rastreável no Git (`git status`).

## Protocolo em Caso de Falha

1. Leia a mensagem completa do erro e corrija a causa raiz.
2. Nunca desabilite regras de lint, testes, foreign keys ou strict mode para contornar falhas.
3. Reexecute o portão que falhou e reporte exatamente o que foi verificado e o resultado obtido.
