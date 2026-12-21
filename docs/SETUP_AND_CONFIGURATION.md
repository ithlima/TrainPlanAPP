# SETUP_AND_CONFIGURATION — Instalação, Configuração e Harness

> **Projeto:** AcadMarjor
> **Missão:** Missão 005 (Base Mobile Expo SDK 58 + Harness Engineering)
> **Nota:** A Missão 004 foi destinada ao Lovable.

---

## 1. Pré-requisitos

- **Node.js:** `>= 22.13.0` (verificado localmente com `v26.7.0`)
- **npm:** `>= 10` (verificado localmente com `11.19.0`)
- **Git**
- **Dispositivo ou Emulador:**
  - Android: Android Studio (AVD) ou app Expo Go em aparelho físico
  - iOS: Xcode Simulator (macOS) ou app Expo Go em aparelho físico

---

## 2. Instalação Reproduzível

```bash
git clone <url-do-repositorio>
cd AcadMarjor
npm install
npm run validate
```

Para iniciar o aplicativo em desenvolvimento:

```bash
# Servidor Metro interativo
npm start

# Abrir no Android
npm run android

# Abrir no iOS (macOS / Expo Go)
npm run ios
```

---

## 3. Dependências Instaladas e Justificativas

Nenhuma dependência paga, comercial ou de nuvem obrigatória foi adicionada (`ADR-0001`).

### Runtime (`dependencies`)

| Pacote                           | Versão     | Justificativa                                                               |
| :------------------------------- | :--------- | :-------------------------------------------------------------------------- |
| `expo`                           | `~58.1.4`  | SDK 58 estável oficial (React Native 0.88, Hermes padrão)                   |
| `react`                          | `19.3.0`   | Versão exigida pelo Expo SDK 58                                             |
| `react-native`                   | `0.88.2`   | Framework mobile multiplataforma oficial do SDK 58                          |
| `expo-router`                    | `~58.1.1`  | Navegação declarativa baseada em arquivos (`src/app/`)                      |
| `expo-linking`                   | `~58.0.17` | Peer obrigatório do `expo-router`                                           |
| `expo-constants`                 | `~58.0.16` | Peer obrigatório do `expo-router`                                           |
| `expo-status-bar`                | `~58.0.6`  | Controle nativo da barra de status                                          |
| `react-native-safe-area-context` | `~5.11.1`  | Peer obrigatório do `expo-router` e áreas seguras iOS/Android               |
| `react-native-screens`           | `~4.31.0`  | Peer obrigatório do `expo-router`                                           |
| `expo-sqlite`                    | `~58.0.19` | Persistência relacional local 100% offline                                  |
| `react-native-svg`               | `15.16.0`  | Versão exata de `bundledNativeModules.json` do SDK 58 para gráficos offline |

### Desenvolvimento e Harness (`devDependencies`)

| Pacote                          | Versão     | Justificativa                                                                        |
| :------------------------------ | :--------- | :----------------------------------------------------------------------------------- |
| `typescript`                    | `~6.0.3`   | Tipagem estática `strict` compatível com SDK 58 e `@typescript-eslint/parser@8.59.0` |
| `@types/react`                  | `~19.3.0`  | Definições de tipo para React 19.3                                                   |
| `jest`                          | `^30.5.2`  | Executor de testes compatível com `jest-expo@58`                                     |
| `jest-expo`                     | `~58.0.17` | Preset oficial de testes Expo SDK 58                                                 |
| `@react-native/jest-preset`     | `^0.88.2`  | Peer obrigatório de `jest-expo@58.0.17`                                              |
| `@types/jest`                   | `^30.0.0`  | Definições de tipo para Jest 30 (`"types": ["jest"]` no `tsconfig.json`)             |
| `@testing-library/react-native` | `^14.1.1`  | Testes comportamentais e de acessibilidade                                           |
| `test-renderer`                 | `^1.3.3`   | Peer obrigatório de RNTL v14 para React 19                                           |
| `eslint`                        | `^9.39.5`  | ESLint v9 Flat Config com verificação de fronteiras arquiteturais                    |
| `eslint-config-expo`            | `~58.0.4`  | Regras oficiais do Expo SDK 58                                                       |
| `eslint-config-prettier`        | `^10.2.0`  | Desativa regras ESLint conflitantes com Prettier                                     |
| `prettier`                      | `^3.10.3`  | Formatação consistente de código e documentação                                      |

> **Nota sobre `expo-doctor`:** executado via `npx --yes expo-doctor` no script `npm run doctor`, sem instalação direta no `package.json`.

---

## 4. Estrutura Física Inicial (`src/`)

```text
src/
  app/            # Rotas Expo Router (_layout.tsx, index.tsx, +not-found.tsx) — sem testes aqui
  components/     # Componentes visuais, BrandMarkSvg, ErrorFallbackView, Error Boundaries, HomeBootstrapScreen
  features/       # Reservado para os módulos funcionais das próximas missões
  domain/         # AppError e Result<T, E> (TypeScript puro)
  database/       # Configuração isolada expo-sqlite (única pasta autorizada a importar expo-sqlite)
  repositories/   # Contratos/ponto de entrada dos futuros repositórios
  services/       # GlobalErrorReporter (100% local/offline, sem SDKs pagos)
  hooks/          # useAppBootstrap (instala handler global de erros)
  theme/          # Tokens tipados de cores, espaçamento, tipografia e alvos de toque
  utils/          # normalizeUnknownError e futuros utilitários puros
tests/
  setup/          # jest.setup.ts (limpeza do reporter após cada teste)
  unit/           # Testes unitários (*.unit.test.ts)
  integration/    # Testes de integração RNTL (*.integration.test.tsx)
assets/
  images/         # icon.png e adaptive-icon.png (1024x1024 gerados localmente)
```

---

## 5. Comandos do Harness Engineering

| Comando                    | O que executa                                                                       |
| :------------------------- | :---------------------------------------------------------------------------------- |
| `npm run validate`         | Pipeline completo: `format:check` → `lint` → `typecheck` → `test:ci` → `doctor`     |
| `npm run format`           | Formata arquivos com Prettier                                                       |
| `npm run format:check`     | Verifica conformidade de formatação                                                 |
| `npm run lint`             | Executa ESLint + bloqueio de `any` + fronteiras arquiteturais                       |
| `npm run typecheck`        | Executa `tsc --noEmit` (`strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`) |
| `npm test`                 | Executa toda a suíte Jest                                                           |
| `npm run test:ci`          | Executa Jest em modo CI (`--ci --runInBand`)                                        |
| `npm run test:unit`        | Executa apenas `tests/unit`                                                         |
| `npm run test:integration` | Executa apenas `tests/integration`                                                  |
| `npm run doctor`           | Executa `npx --yes expo-doctor` (20 verificações do SDK 58)                         |
| `npm run android`          | Inicia o app no Android                                                             |
| `npm run ios`              | Inicia o app no iOS                                                                 |

---

## 6. Tratamento Global de Erros

- **`GlobalErrorReporter`** (`src/services/error/GlobalErrorReporter.ts`): armazena até 50 erros em memória (buffer circular), normaliza erros desconhecidos com `normalizeUnknownError` (zero `any`), notifica listeners isolados e encadeia com segurança no `ErrorUtils` global do React Native.
- **`GlobalErrorBoundary`** (`src/components/error/GlobalErrorBoundary.tsx`): protege a árvore React no `_layout.tsx`, exibindo fallback acessível em português com botão `"Tentar novamente"`.
- **`RouteErrorBoundary`** (`src/components/error/RouteErrorBoundary.tsx`): exportado como `ErrorBoundary` no `_layout.tsx` para erros de rota do Expo Router.

---

## 7. Fronteiras Arquiteturais Aplicadas pelo ESLint

- `src/**/*.{ts,tsx}` (exceto `src/database/`): proibido importar `expo-sqlite`.
- `src/domain/` e `src/utils/`: proibido importar `react`, `react-native`, `expo`, `expo-router`, `expo-sqlite` ou `react-native-svg`.
- `src/app/`, `src/components/` e `src/hooks/`: proibido importar `src/database` ou `src/repositories` diretamente.
- Global (`**/*.{ts,tsx}`): `@typescript-eslint/no-explicit-any` configurado como `error`.
