---
name: expo-mobile
description: >-
  Define padrões técnicos para desenvolver e alterar o aplicativo AcadMarjor com React Native, TypeScript strict, Expo SDK 58 estável, Expo Router, expo-sqlite, react-native-svg e React Native Testing Library. Use sempre ao estruturar, implementar ou revisar código mobile, banco local ou gráficos.
---

# Skill: Engenharia Mobile Expo SDK 58 — AcadMarjor

## Quando Usar

Ative esta skill ao:

- Inicializar o projeto Expo ou instalar dependências (somente quando autorizado por missão).
- Criar/alterar rotas Expo Router, telas, formulários ou gráficos `react-native-svg`.
- Projetar ou modificar schemas, migrações, transações ou repositórios em `expo-sqlite`.
- Escrever testes com Jest e React Native Testing Library.

## Referência Oficial da Stack

- **Expo SDK 58 estável** (`expo@^58.0.0`), **React Native 0.88**, **React 19.3.0**, **Node >=22.13.x**.
- Sempre instale pacotes do ecossistema Expo/React Native usando **`npx expo install <pacote>`** para garantir versões compatíveis com o SDK.
- Antes de atualizar o SDK em revisão futura, verifique oficialmente a versão estável vigente e registre um ADR.

## Estrutura de Pastas Atual (`src/`)

```text
src/
  app/            # Rotas Expo Router (arquivos finos; nenhum arquivo de teste aqui)
  components/     # Componentes visuais, BrandMarkSvg, ErrorFallbackView e Error Boundaries
  features/       # Módulos funcionais futuros (exercises, templates, sessions, calendar, analytics, backup)
  domain/         # Entidades, value objects, AppError, Result e contratos puros
  database/       # Única camada autorizada a importar expo-sqlite
  repositories/   # Implementações concretas de repositórios
  services/       # Casos de uso e serviços (ex.: GlobalErrorReporter)
  hooks/          # Hooks React de ciclo de vida e apresentação
  theme/          # Tokens tipados de cores, espaçamento, tipografia e alvos de toque
  utils/          # Funções puras determinísticas
tests/
  setup/          # jest.setup.ts
  unit/           # Testes unitários
  integration/    # Testes de integração RNTL
```

## Diretrizes de `expo-sqlite`

1. **Chaves estrangeiras sempre ativas:** execute `PRAGMA foreign_keys = ON;` ao abrir a conexão.
2. **Migrações versionadas:** gerencie evolução de schema via tabela de versão / `PRAGMA user_version`, nunca apagando dados do usuário.
3. **Transações atômicas:** use transações explícitas em operações compostas — principalmente **Check-in** (gravação/congelamento da sessão + snapshot + atualização da Referência Mais Recente) e **importação de backup**.
4. **Datas e números:**
   - Datas de calendário e treinos do dia: string civil local **`YYYY-MM-DD`** (evita mudança indevida de dia por fuso horário UTC).
   - Timestamps técnicos (`createdAt`, `updatedAt`, `completedAt`): ISO-8601 UTC.
   - Cargas: trate precisão decimal com cuidado (ex.: `0.5 kg`, `2.5 kg`) evitando artefatos de ponto flutuante na exibição e em comparações.
5. **Consultas parametrizadas:** nunca concatene entrada do usuário em strings SQL.
6. **Snapshots obrigatórios:** tabelas de sessão/histórico armazenam cópia própria dos nomes, ordem e valores executados; não dependa apenas de `JOIN` com a tabela de modelos atuais.

## Diretrizes de Gráficos (`react-native-svg`)

1. **Cálculo fora da UI:** escalas, pontos, séries, mínimos/máximos, PRs e variações devem ser calculados em funções puras em `src/domain/` ou `src/services/`.
2. **Apenas dados executados:** gráficos de evolução nunca incluem metas planejadas de modelos nem rascunhos não concluídos.
3. **Offline e leve:** renderize diretamente com `Svg`, `Path`, `Line`, `Circle`, `Rect`, `Text` e `G` de `react-native-svg`, sem fontes ou imagens remotas.
4. **Estados vazios claros:** trate explicitamente 0 pontos (sem sessões), 1 ponto e séries longas.

## Diretrizes de UI, Acessibilidade e Testes (RNTL)

1. **Arquivos de rota finos:** `app/*.tsx` conecta parâmetros de rota à tela em `src/ui/`.
2. **Acessibilidade nativa:** forneça `accessibilityLabel` e `accessibilityRole` em botões, inputs de série (carga/repetições), check-ins e controles do calendário.
3. **Testabilidade:** escreva testes RNTL priorizando consultas acessíveis (`getByRole`, `getByLabelText`, `getByText`) e evite depender de detalhes internos de implementação.
4. **Custo zero e offline:** proibido adicionar SDKs de analytics pagos, crash reporters comerciais ou assets dependentes de internet.
