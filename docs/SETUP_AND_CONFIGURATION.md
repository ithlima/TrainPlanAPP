# SETUP_AND_CONFIGURATION — Instalação, Configuração e Harness

> **Projeto:** AcadMarjor (`v1.0.0`)
> **Missão:** Missão 005 (Base Mobile) · Missão 012 (Auditoria Final e Release `1.0.0`)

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

---

## 8. Procedimento de Backup e Restauração

Disponível diretamente no app em **Perfil → Backup e restauração** (`/backup`), 100% offline:

1. **Exportação JSON completa (`v2`):** gera arquivo versionado contendo todas as 11 coleções de negócio, contagens e hash SHA-256 de integridade (`PRAGMA quick_check` + `PRAGMA foreign_key_check` executados antes da exportação).
2. **Exportação CSV analítica (RFC 4180):** gera planilhas seguras (com neutralização contra CSV Injection) para histórico de séries, catálogo de exercícios e resumo de modelos. **Importante:** CSV é apenas analítico e não substitui o backup JSON.
3. **Importação / Restauração JSON:**
   - Valida **100% em memória** (formato, versão, contagens, foreign keys internas e hash SHA-256) antes de qualquer escrita.
   - Aceita de forma retrocompatível backups `schemaVersion = 1` e `schemaVersion = 2`.
   - **Modo `MERGE` (padrão):** mescla novos registros evitando duplicação por ID e por assinatura canônica de sessão concluída.
   - **Modo `REPLACE` (destrutivo):** exige **confirmação explícita obrigatória** antes de habilitar o botão de restauração e executa em transação única com rollback automático em caso de falha.
   - Após qualquer importação, recalcula deterministicamente `template_set_latest_references` (`TX-06`).

---

## 9. Procedimento de Compilação (100% Gratuito / Local)

### Validação de Bundles Hermes (Android e iOS)

```bash
npx expo export --platform android --platform ios --output-dir .expo-verify-dist
```

### Android (APK / AAB local via Gradle — custo zero)

Pré-requisitos: Android Studio, JDK 17 e Android SDK configurados localmente.

```bash
npx expo prebuild --platform android
cd android
./gradlew assembleRelease   # Gera APK local (ou bundleRelease para AAB)
```

> _Nota de ambiente:_ na máquina Windows auditada nesta missão não há emulador Android (`adb`) nem SDK nativo configurado; a validação executada aqui cobriu `expo-doctor` (`20/20`), `expo install --check` e `expo export` Hermes (Android + iOS).

### iOS (IPA local via Xcode — requer macOS)

Pré-requisitos: computador macOS com Xcode instalado e CocoaPods.

```bash
npx expo prebuild --platform ios
cd ios
pod install
# Abra o arquivo .xcworkspace no Xcode e execute Product → Archive ou simule em um iPhone Simulator.
```

> _Limitação registrada:_ compilação nativa e execução em simulador iOS **não** puderam ser executadas neste ambiente Windows; apenas o bundle JS/Hermes iOS (`npx expo export --platform ios`) e `expo-doctor` foram validados aqui.

---

## 10. Publicação Gratuita Web/PWA no Cloudflare Pages

1. Acesse o painel do **Cloudflare Pages** (plano gratuito) e conecte o repositório Git (ou faça upload manual da pasta `dist/`).
2. Configure o build:
   - **Build command:** `npx expo export --platform web`
   - **Build output directory:** `dist`
   - **Node version (`NODE_VERSION`):** `22` (ou superior compatível)
3. Os arquivos em `public/` são copiados automaticamente para `dist/`:
   - `_headers`: aplica `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: require-corp`, `Cross-Origin-Resource-Policy: same-origin`, `Content-Type: application/wasm` e políticas de cache.
   - `_redirects`: fallback SPA `/* /index.html 200`.
   - `manifest.json`, `sw.js`, `apple-touch-icon.png` e `icons/*.png`.
4. **Roteiro de validação manual pós-deploy HTTPS (13 itens obrigatórios):**
   1. Criar um treino no dispositivo. 2. Fechar o navegador/PWA. 3. Reabrir. 4. Confirmar persistência. 5. Desativar internet (Modo Avião). 6. Confirmar carregamento offline via Service Worker. 7. Criar registros offline. 8. Restaurar internet. 9. Confirmar permanência dos registros. 10. Testar Safari no iPhone (incluindo `crossOriginIsolated === true`). 11. Adicionar à Tela Inicial (iPhone/Android). 12. Testar Chrome no Android. 13. Confirmar isolamento entre dispositivos distintos.

---

## 11. Procedimento de Manutenção

1. **Novas migrações SQLite:** nunca edite `0001_initial_schema.ts` nem `0002_exercise_progression_settings.ts` (protegidas por checksum SHA-256). Sempre crie `000N_<nome>.ts` e registre em `DATABASE_MIGRATIONS`.
2. **Qualidade obrigatória antes de release:** sempre execute `npm run validate` e `npx expo install --check`.
3. **Política de tema:** nunca importe `colors` estaticamente em componentes UI; utilize `useThemeColors()` / `useTheme()` / `usePlatePalette()`.
4. **Política de custo zero:** mantenha o projeto sem serviços pagos, BaaS ou APIs comerciais (`ADR-0001`).
