# WEB_PWA_ARCHITECTURE.md — Arquitetura Oficial Web/PWA + Nativo

> **Projeto:** AcadMarjor
> **Base:** React Native + Expo SDK 58 + Expo Router + `expo-sqlite` (`wa-sqlite.wasm` na Web)
> **Hospedagem Web:** Cloudflare Pages (plano gratuito, somente arquivos estáticos)
> **Status:** Implementado (`metro.config.js`, `app.json`, `public/*`, `src/app/+html.tsx`, `src/database/config.ts`, `src/features/backup/backupFileTransfer.ts`). Validado via `npm run validate` e `npx expo export --platform web --platform android --platform ios`.

---

## 1. Visão Geral Multiplataforma

O AcadMarjor mantém uma **única base de código** React Native + Expo (`src/domain/`, `src/services/`, `src/repositories/`, `src/features/`, `src/components/`, `src/theme/`) compilada para três alvos sem qualquer backend remoto:

```mermaid
flowchart TB
  subgraph Base["Base Única AcadMarjor (100% TypeScript Strict)"]
    UI["Presentation (src/app, src/features, src/components)"]
    SVC["Application Services (src/services)"]
    DOM["Domain Puro (src/domain)"]
    REP["Repositories (src/repositories)"]
    DB["Database Layer (src/database)"]
    UI --> SVC --> DOM
    SVC --> REP --> DB
    REP --> DOM
  end

  subgraph Targets["Alvos de Execução (Sem Backend Remoto)"]
    AND["Android Nativo\nexpo-sqlite C/JNI (WAL)"]
    IOS["iOS Nativo\nexpo-sqlite C/ObjC (WAL)"]
    WEB["Web / PWA (Cloudflare Pages Estático)\nexpo-sqlite Web Worker + wa-sqlite.wasm\nAccessHandlePoolVFS (OPFS Local)"]
  end

  DB --> AND
  DB --> IOS
  DB --> WEB
```

### Invariantes de Privacidade e Isolamento

- Nenhum usuário cria conta ou realiza login.
- Não existe servidor de aplicação, banco remoto ou painel administrativo.
- Cada navegador/dispositivo possui um banco SQLite **100% isolado** pela política _Same-Origin_ e pelo armazenamento privado do dispositivo (OPFS na Web; sandbox do app no Android/iOS).
- O Cloudflare Pages apenas entrega arquivos estáticos (`HTML`, `JS`, `CSS`, `WASM`, `manifest.json`, `sw.js`, ícones).

---

## 2. Persistência Local (`expo-sqlite`) por Plataforma

| Aspecto                                        | Android / iOS Nativo                     | Web / PWA                                               |
| :--------------------------------------------- | :--------------------------------------- | :------------------------------------------------------ |
| Motor                                          | SQLite nativo embarcado                  | `wa-sqlite.wasm` em Web Worker oficial do `expo-sqlite` |
| Armazenamento físico                           | Sandbox privado do app (`acadmarjor.db`) | **OPFS** via `AccessHandlePoolVFS`                      |
| `PRAGMA foreign_keys`                          | `ON` (obrigatório)                       | `ON` (obrigatório)                                      |
| `PRAGMA journal_mode`                          | `WAL`                                    | Omitido / `DELETE` (evita restrições do VFS OPFS)       |
| `PRAGMA busy_timeout`                          | `5000`                                   | `5000`                                                  |
| `PRAGMA temp_store`                            | `MEMORY`                                 | `MEMORY`                                                |
| Transações                                     | `BEGIN IMMEDIATE` + `AsyncMutex`         | `BEGIN IMMEDIATE` + `AsyncMutex`                        |
| APIs `*Sync` / `withExclusiveTransactionAsync` | Não usadas                               | Não usadas (100% assíncrono)                            |
| Migrações versionadas                          | `0001` + `0002` (SHA-256)                | Mesmas migrações `0001` + `0002` (SHA-256)              |

### Requisitos de Segurança do Navegador (`crossOriginIsolated`)

Para habilitar `SharedArrayBuffer` exigido pelo `expo-sqlite` na Web (e compatibilidade máxima com Safari iOS e Chrome Android):

- Contexto seguro obrigatório: `https://` em produção (Cloudflare Pages fornece HTTPS gratuito) ou `http://localhost` em desenvolvimento.
- Cabeçalhos obrigatórios:
  - `Cross-Origin-Opener-Policy: same-origin`
  - `Cross-Origin-Embedder-Policy: require-corp`
  - `Cross-Origin-Resource-Policy: same-origin`

> Como o AcadMarjor não incorpora scripts, imagens, fontes ou iframes de domínios externos, `require-corp` oferece isolamento completo inclusive em versões do Safari iOS que não suportam `credentialless`.

---

## 3. Hospedagem Estática — Cloudflare Pages (Plano Gratuito)

### Build e Saída

- **Comando de build:** `npx expo export --platform web`
- **Diretório de saída:** `dist/`
- **Configuração no `app.json`:** `web: { bundler: "metro", output: "single", favicon: "./assets/images/icon.png" }`
- **Serviços pagos:** nenhum (sem Workers pagos, sem D1, sem R2, sem KV, sem Functions).

### `public/_headers` (Especificação)

```text
/*
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp
  Cross-Origin-Resource-Policy: same-origin
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer

/
  Cache-Control: no-cache

/index.html
  Cache-Control: no-cache

/sw.js
  Cache-Control: no-cache, no-store, must-revalidate

/manifest.json
  Cache-Control: public, max-age=3600

/*.wasm
  Content-Type: application/wasm
  Cache-Control: public, max-age=31536000, immutable

/_expo/static/*
  Cache-Control: public, max-age=31536000, immutable
```

### Fallback SPA (Cloudflare Workers Static Assets e Cloudflare Pages)

- **Cloudflare Workers Static Assets (`wrangler.jsonc`):** configurado com `"not_found_handling": "single-page-application"` e `"directory": "dist"`, garantindo fallback SPA para rotas do Expo Router sem executar o wizard interativo do Wrangler nem refazer o build.
- **Cloudflare Pages:** como não existe `404.html` em `dist/`, o Cloudflare Pages já aplica automaticamente o fallback SPA para `/index.html`.
- **Importante:** não criar `public/_redirects` com `/* /index.html 200`, pois a Cloudflare rejeita essa regra com o erro `100324` (loop infinito devido à normalização de `.html`/`/index`).

> Todos os arquivos em `public/` são copiados automaticamente para `dist/` pelo `npx expo export --platform web`.

---

## 4. Arquitetura PWA e Experiência Safari iOS / Android

### 4.1 `public/manifest.json`

- `name`: `"AcadMarjor"`
- `short_name`: `"AcadMarjor"`
- `description`: `"Diário pessoal de musculação 100% offline e privado."`
- `start_url`: `"/"`
- `scope`: `"/"`
- `display`: `"standalone"`
- `orientation`: `"portrait"`
- `background_color`: `"#0d0f10"`
- `theme_color`: `"#0d0f10"`
- `lang`: `"pt-BR"`
- `icons`: `icon-192.png` (`192x192`), `icon-512.png` (`512x512`), `icon-512-maskable.png` (`512x512`, `purpose: "maskable"`).

### 4.2 `src/app/+html.tsx` (Suporte Safari iPhone + Registro SW)

- `<html lang="pt-BR">`
- `<meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover" />`
- `<meta name="theme-color" content="#0d0f10" />`
- `<meta name="apple-mobile-web-app-capable" content="yes" />`
- `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />`
- `<meta name="apple-mobile-web-app-title" content="AcadMarjor" />`
- `<link rel="manifest" href="/manifest.json" />`
- `<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />`
- Script inline mínimo para registrar `/sw.js` apenas em produção (`https:` ou `localhost`) e sem bibliotecas externas.

### 4.3 Estratégia de Cache Controlado (`public/sw.js`)

O primeiro acesso exige internet para baixar a aplicação. Após a instalação do Service Worker, o AcadMarjor funciona **offline**:

1. **Instalação (`install`):** pré-cacheia `/` (ou `/index.html`), `/manifest.json`, `/apple-touch-icon.png` e ícones PWA; não falha silenciosamente em erros de rede críticos.
2. **Ativação (`activate`):** remove todos os caches de versões anteriores (`CACHE_VERSION` diferente) e assume controle das abas com `clients.claim()`.
3. **Interceptação (`fetch`) — somente `GET` da mesma origem:**
   - **Ignora** `/sw.js` (sempre da rede para permitir atualizações rápidas).
   - **Navegação HTML (`request.mode === 'navigate'`):** estratégia **Network-First** com fallback para `/index.html` em cache quando offline. Preserva os cabeçalhos HTTP originais (`COOP`/`COEP`/`CORP`).
   - **Ativos imutáveis (`/_expo/static/*`, `*.wasm`, imagens em `/icons/`):** estratégia **Cache-First**, armazenando o `.wasm` e os chunks JS/CSS no primeiro carregamento para garantir execução 100% offline subsequente.
   - **Nunca** intercepta nem envia dados para domínios externos.

---

## 5. Backup e Restauração na Web/PWA

- O formato **JSON versionado (`schemaVersion = 2`, retrocompatível com `v1`, SHA-256)** e as **3 exportações CSV (RFC 4180)** permanecem idênticos aos do app nativo.
- **No Android/iOS nativo:** preserva `Share.share` e colagem/validação manual.
- **Na Web/PWA:** adiciona helpers puros isolados para:
  - **Exportar como download local** (`Blob` + URL temporária + `<a download="acadmarjor-backup-YYYY-MM-DD.json">`).
  - **Importar selecionando arquivo local** (`<input type="file" accept="application/json,.json">`), mantendo também a opção de colar o texto JSON.
- **Aviso explícito ao usuário:** na tela de Backup (`BackupScreen`), exibir orientação clara recomendando exportar backups regularmente — especialmente para quem usa no Safari/iPhone, onde o navegador pode limpar dados de sites não instalados na Tela Inicial após períodos longos sem uso.

---

## 6. Plano de Implementação Incremental (Pós-Aprovação)

1. **Etapa A — Base Web e `expo-sqlite` WASM:**
   - Instalar `react-dom` e `react-native-web` via `npx expo install`.
   - Criar `metro.config.js` (extensão `wasm` + headers `COOP`/`COEP`/`CORP` em dev).
   - Atualizar `app.json` (`web.bundler: "metro"`, `web.output: "single"`).
   - Adaptar `REQUIRED_SQLITE_PRAGMAS` em `src/database/config.ts` por plataforma (`WAL` somente nativo) e adicionar tratamento amigável para lock OPFS / múltiplas abas / falta de `crossOriginIsolated`.
2. **Etapa B — Infraestrutura PWA e Cloudflare Pages:**
   - Gerar ícones PNG estáticos (`180x180`, `192x192`, `512x512`, `512x512` maskable) a partir do ícone oficial local.
   - Criar `public/manifest.json`, `public/_headers`, `public/_redirects`, `public/sw.js` e `src/app/+html.tsx`.
3. **Etapa C — Ergonomia Web no Backup:**
   - Adicionar download/upload local de arquivo em `BackupScreen` isolado para `Platform.OS === 'web'` + orientação visível de backup periódico.
   - Não alterar regras de negócio (`src/domain/`, `src/services/`, `src/repositories/`).
4. **Etapa D — Validação Completa e Roteiro de Testes:**
   - Atualizar testes automatizados (incluindo verificação de PRAGMAs Web vs. nativo e presença/consistência de `manifest.json`, `_headers`, `_redirects`).
   - Executar `npm run validate`, `npx expo install --check` e `npx expo export --platform web --platform android --platform ios`.
   - Publicar no Cloudflare Pages (gratuito) e executar manualmente os 13 cenários obrigatórios no Safari/iPhone e Chrome/Android.
