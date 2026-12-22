# WEB_DEPLOYMENT_AUDIT.md — Auditoria de Compatibilidade Web/PWA

> **Projeto:** AcadMarjor (`v1.0.0`)
> **Escopo:** Atualização oficial de escopo para publicação **Web/PWA** estática no **Cloudflare Pages** (plano gratuito), mantendo **Android nativo**, **iOS nativo** e **SQLite** como banco principal 100% local por dispositivo.
> **Status:** Implementado (Etapas A–D concluídas e validadas em build estático; pendente apenas validação manual em iPhone Safari e Android Chrome reais após deploy HTTPS no Cloudflare Pages).

---

## 1. Resumo Executivo e Alinhamento com a Governança

A expansão para **Web/PWA** preserva integralmente os princípios invioláveis do projeto (`ADR-0001` a `ADR-0009`):

- **Custo Zero (`ADR-0001`):** hospedagem estática no plano gratuito do Cloudflare Pages, sem banco remoto, sem APIs pagas, sem autenticação e sem serviços de sincronização.
- **Privacidade e Isolamento Total:** cada dispositivo/navegador mantém seu próprio banco SQLite local isolado pela origem (`Origin`). Nenhum treino, carga, repetição, histórico ou dado pessoal é transmitido para servidores ou painel administrativo.
- **Reaproveitamento da Base `v1.0.0`:** React Native + Expo SDK 58 + Expo Router + `expo-sqlite` + `react-native-svg` permanecem como base única multiplataforma. A lógica de negócio (`src/domain/`, `src/services/`, `src/repositories/`) não é alterada.

---

## 2. Auditoria Técnica da Base `v1.0.0` para Web/PWA

### 2.1 Banco de Dados (`expo-sqlite@58.0.19`)

Inspeção direta do pacote instalado (`node_modules/expo-sqlite/`):

- **Arquivos oficiais Web encontrados:** `web/SQLiteModule.ts`, `web/worker.ts`, `web/WorkerChannel.ts`, `web/wa-sqlite/wa-sqlite.js`, `web/wa-sqlite/wa-sqlite.wasm` e `web/wa-sqlite/AccessHandlePoolVFS.js`.
- **Arquitetura Web oficial:** o `expo-sqlite` executa o SQLite compilado em WebAssembly (`wa-sqlite.wasm`) dentro de um **Web Worker** dedicado, persistindo os arquivos do banco via **OPFS** (`Origin Private File System` através de `AccessHandlePoolVFS`).
- **Aderência já pronta no `AcadMarjor`:**
  - [expoSqliteDriver.ts](../src/database/expoSqliteDriver.ts) utiliza exclusivamente APIs assíncronas (`openDatabaseAsync`, `execAsync`, `runAsync`, `getFirstAsync`, `getAllAsync`, `closeAsync`).
  - Já evita `withExclusiveTransactionAsync()` (não suportado na Web).
  - Já evita APIs síncronas (`*Sync`), que exigem busy-loop com `SharedArrayBuffer`/`Atomics` na thread principal.
  - Serializa todas as operações através de `AsyncMutex` e abre transações `BEGIN IMMEDIATE` na própria conexão configurada.
- **Adaptação obrigatória na Web:**
  - Em [config.ts](../src/database/config.ts), `REQUIRED_SQLITE_PRAGMAS` inclui `PRAGMA journal_mode = WAL;`. Na Web sobre `AccessHandlePoolVFS`/OPFS, `WAL` não deve ser assumido como suportado/necessário; será necessário aplicar `PRAGMA` condicional por plataforma:
    - **Android / iOS nativo:** manter intactos `WAL`, `synchronous = NORMAL`, `foreign_keys = ON`, `busy_timeout = 5000`, `temp_store = MEMORY`.
    - **Web:** manter obrigatoriamente `foreign_keys = ON`, `busy_timeout = 5000`, `temp_store = MEMORY` (omitir `WAL` ou usar `journal_mode = DELETE`), validando `PRAGMA foreign_keys;` igual a `1` na inicialização.

### 2.2 Dependências Faltantes para Build Web

O `package.json` atual (`v1.0.0`) não possui as dependências de runtime Web do Expo SDK 58:

- `react-dom` (versão compatível com `react@19.3.0`)
- `react-native-web` (versão oficial do Expo SDK 58)

Ambas são **open source e gratuitas**, instaláveis via `npx expo install react-dom react-native-web`.

### 2.3 Metro Bundler e Arquivos `.wasm`

O repositório ainda não possui `metro.config.js`. Para que o `expo-sqlite` Web empacote `wa-sqlite.wasm` corretamente em desenvolvimento e produção:

- Criar `metro.config.js` baseado em `getDefaultConfig(__dirname)`.
- Garantir `'wasm'` em `config.resolver.assetExts`.
- Configurar `config.server.enhanceMiddleware` em desenvolvimento para enviar `Cross-Origin-Embedder-Policy: require-corp`, `Cross-Origin-Opener-Policy: same-origin` e `Cross-Origin-Resource-Policy: same-origin`.

### 2.4 Expo Router e `app.json`

- `app.json` ainda não possui bloco `"web"`. Será necessário configurar:
  - `bundler: "metro"`
  - `output: "single"` (SPA estática compatível com `_redirects` no Cloudflare Pages)
  - `favicon: "./assets/images/icon.png"`
- Criar `src/app/+html.tsx` para definir idioma `pt-BR`, meta tags PWA e Safari iOS (`apple-mobile-web-app-capable`, `apple-touch-icon`, `viewport-fit=cover`, `theme-color`), link para `/manifest.json` e registro do Service Worker `/sw.js`.

### 2.5 APIs Nativas e Ergonomia Web

| Recurso Atual (`v1.0.0`)                    | Situação na Web                                     | Ação Recomendada                                                                                                                                                                     |
| :------------------------------------------ | :-------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `react-native-svg` (`15.16.0`)              | Compatível com Web                                  | Manter como está; validar visualmente após build Web                                                                                                                                 |
| `SafeAreaView` / `Tabs` / `Stack` / `Modal` | Compatível via `react-native-web`                   | Ajustar viewport (`viewport-fit=cover`, `100dvh`)                                                                                                                                    |
| `KeyboardAvoidingView`                      | Comportamento noop/parcial no Safari/Chrome Web     | Manter no nativo; validar rolagem com teclado virtual no iPhone/Android                                                                                                              |
| `Share.share` em `BackupScreen.tsx`         | Nem sempre disponível em navegadores desktop/móveis | Preservar `Share.share` no nativo e adicionar na Web download direto (`Blob` + `<a download>`) e upload de arquivo (`<input type="file">`), mantendo também a colagem manual de JSON |
| `ThemeProvider` claro/escuro                | Compatível                                          | Sincronizar `theme-color` / aparência inicial sem flash                                                                                                                              |

---

## 3. Matriz de Riscos Técnicos e Mitigações

| ID     | Risco                                                                                                                                                              | Impacto | Probabilidade | Mitigação                                                                                                                                                                                                                                                                                                                               |
| :----- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-----: | :-----------: | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **R1** | `COEP: credentialless` não ativa `crossOriginIsolated` em versões mais antigas do Safari iOS (impedindo `SharedArrayBuffer`)                                       |  Alto   |     Média     | Como o AcadMarjor **não** carrega scripts, fontes ou imagens de terceiros, usar `Cross-Origin-Embedder-Policy: require-corp`, `Cross-Origin-Opener-Policy: same-origin` e `Cross-Origin-Resource-Policy: same-origin` no Cloudflare Pages e no Metro dev server.                                                                        |
| **R2** | `PRAGMA journal_mode = WAL;` falhar ou degradar no `AccessHandlePoolVFS` (OPFS) na Web                                                                             |  Alto   |     Média     | Separar os PRAGMAs por plataforma (`Platform.OS === 'web'`), mantendo `WAL` exclusivamente em Android/iOS nativo e preservando `PRAGMA foreign_keys = ON;` em todas as plataformas.                                                                                                                                                     |
| **R3** | Múltiplas abas abertas simultaneamente no mesmo navegador disputarem o lock exclusivo do `FileSystemSyncAccessHandle` (OPFS)                                       |  Médio  |     Média     | Detectar erro de inicialização/lock na Web no `AppServicesProvider` e exibir mensagem amigável em português orientando fechar outras abas abertas do AcadMarjor, com botão **"Tentar novamente"**.                                                                                                                                      |
| **R4** | Política de retenção do **Safari iOS** (ITP pode limpar dados de sites não instalados na Tela Inicial após ~7 dias sem visita) e restrições de OPFS em aba privada |  Alto   |     Média     | Incentivar instalação na Tela Inicial (`display: "standalone"`), exibir orientação clara na tela de Backup e no primeiro uso recomendando cópias periódicas de backup JSON, e exibir erro amigável caso OPFS esteja bloqueado (ex.: navegação privada).                                                                                 |
| **R5** | Service Worker (`sw.js`) quebrar cabeçalhos `COOP`/`COEP`, não cachear `.wasm` (quebrando offline) ou travar usuários em versão antiga                             |  Alto   |     Média     | Manter Service Worker enxuto e versionado (`CACHE_VERSION`), sem reconstruir respostas perdendo headers HTTP; fazer pré-cache explícito da casca SPA, `manifest.json`, ícones e do asset `.wasm`; usar `NetworkFirst` para navegação HTML e `CacheFirst` para `/_expo/static/` e `.wasm`, limpando caches antigos no evento `activate`. |
| **R6** | Regressão no build ou comportamento do Android/iOS nativo                                                                                                          |  Alto   |     Baixa     | Não alterar regras de negócio (`src/domain/`, `src/services/`, `src/repositories/`). Isolar diferenças Web com `Platform.OS === 'web'` ou extensões `*.web.ts`. Reexecutar `npm run validate` e `npx expo export --platform android --platform ios --platform web` em cada etapa.                                                       |
| **R7** | Limitação de teste físico neste ambiente Windows (sem macOS/Safari iPhone e sem emulador Android `adb`)                                                            |  Médio  |     Alta      | Registrar explicitamente a limitação. Após deploy em URL HTTPS do Cloudflare Pages (preview ou produção), executar o roteiro manual de 13 passos em iPhone real (Safari) e Android real (Chrome).                                                                                                                                       |

---

## 4. Critérios de Aceitação (Web/PWA)

### 4.1 Os 13 Testes Obrigatórios de Aceitação

1. Criar um treino/modelo em um dispositivo na versão Web/PWA.
2. Fechar completamente o navegador / app instalado na Tela Inicial.
3. Abrir novamente o AcadMarjor no mesmo dispositivo.
4. Confirmar que o treino, séries e histórico permanecem persistidos localmente.
5. Desativar a internet (Modo Avião).
6. Abrir o AcadMarjor e confirmar carregamento e funcionamento **100% offline** via cache PWA.
7. Criar/executar registros de treino enquanto offline (incluindo check-in).
8. Restaurar a conexão com a internet.
9. Confirmar que todos os registros feitos offline permanecem disponíveis e íntegros (sem perda nem sobrescrita).
10. Testar no **Safari do iPhone** (layout, safe area, rolagem, teclado numérico, `crossOriginIsolated === true`, carregamento do `.wasm`).
11. Testar **Adição à Tela Inicial** (iPhone Safari e Android Chrome) com ícone, nome `AcadMarjor` e abertura em modo `standalone`.
12. Testar no **Android** (Chrome — uso normal, offline, backup e restauração).
13. Verificar **isolamento entre dispositivos diferentes** (dados criados no dispositivo A não aparecem no dispositivo B; zero requisições de dados pessoais na aba Network).

### 4.2 Portões Técnicos e de Custo

- `npm run validate` 100% aprovado (`format:check`, `lint`, `typecheck`, `test:ci`, `expo-doctor`).
- `npx expo export --platform web`, `--platform android` e `--platform ios` concluídos com sucesso.
- Arquivo `.wasm` presente no bundle estático `dist/` e carregado em contexto seguro (`https://` ou `localhost`).
- Cabeçalhos `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: require-corp` e `Cross-Origin-Resource-Policy: same-origin` configurados em `public/_headers`.
- Zero chamadas a APIs pagas, backend remoto, autenticação, telemetria ou sincronização.
- Orientação explícita de backup periódico visível na interface de Backup.
