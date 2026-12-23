# DISTRIBUTION.md — Guia de Identidade e Distribuição Gratuita do EvoluSet

> **Aplicativo:** **EvoluSet**
> **Slogan:** _"Seu treino. Sua evolução."_
> **Versão atual:** `1.0.0` (`versionCode: 1` / `buildNumber: "1"`)
> **Modelo de custo:** **100% Gratuito (Custo Zero)** — sem Play Store, sem App Store, sem backend e sem assinaturas obrigatórias.

---

## 1. Identidade Oficial e Metadados

| Propriedade                     | Valor                                                                     | Arquivo fonte                |
| :------------------------------ | :------------------------------------------------------------------------ | :--------------------------- |
| Nome comercial (`name`)         | `EvoluSet`                                                                | `app.json`                   |
| Nome curto (`short_name`)       | `EvoluSet`                                                                | `public/manifest.json`       |
| Slogan                          | `Seu treino. Sua evolução.`                                               | `app.json`, UI, PWA          |
| Slug Expo (`slug`)              | `evoluset`                                                                | `app.json`                   |
| Esquema de deep link (`scheme`) | `evoluset`                                                                | `app.json`                   |
| `applicationId` Android         | `com.evoluset.app`                                                        | `app.json`                   |
| `bundleIdentifier` iOS          | `com.evoluset.app`                                                        | `app.json`                   |
| Versão pública (`version`)      | `1.0.0`                                                                   | `app.json`                   |
| `versionCode` Android           | `1`                                                                       | `app.json`                   |
| `buildNumber` iOS               | `1`                                                                       | `app.json`                   |
| Banco SQLite local              | `acadmarjor.db` (preservado para zero perda de dados de usos prévios)     | `src/database/config.ts`     |
| Identificador de backup JSON    | `EvoluSet` (aceita backups legados `AcadMarjor` por retrocompatibilidade) | `src/domain/backup/types.ts` |
| Ícone principal / adaptativo    | `1024×1024` PNG (`assets/images/icon.png`, `adaptive-icon.png`)           | `app.json`                   |
| Ícones PWA                      | `180×180`, `192×192`, `512×512`, `512×512` maskable                       | `public/manifest.json`       |

---

## 2. Distribuição Android — APK Assinado (Expo EAS Build Gratuito)

O arquivo [eas.json](../eas.json) está configurado para gerar **APK assinado e diretamente instalável** sem depender da Google Play Store:

- **`preview` (padrão de distribuição direta):** `distribution: "internal"`, `android.buildType: "apk"`, `credentialsSource: "remote"`.
- **`production` (release direta):** `distribution: "internal"`, `android.buildType: "apk"`, `credentialsSource: "remote"`.
- **`production-store` (opcional futuro):** `distribution: "store"`, `android.buildType: "app-bundle"` (caso um dia queira publicar na Google Play).
- **`cli.appVersionSource: "local"`:** o versionamento (`version` e `versionCode`) é controlado diretamente no `app.json` do repositório Git.

### 2.1 Limites do Plano Gratuito Expo (EAS Build)

O plano **Free** da Expo permite gerar builds Android na nuvem sem custo mensal:

- Até **15 builds Android por mês** (e até 30 no total somando outras plataformas conforme política vigente da Expo — verifique sempre no painel `expo.dev/accounts/<usuario>/settings/billing` antes de disparar vários builds em sequência).
- Sem fila prioritária (tempo típico de fila + compilação: 5 a 15 minutos).
- **Recomendação:** sempre rode `npm run validate` **antes** de executar um build na nuvem para não desperdiçar cota gratuita com erros de lint, tipo ou teste.
- **Alternativa 100% local (sem consumir cota):** `npm run build:android:apk:local` (exige macOS/Linux ou WSL2 com Android SDK + JDK configurados).

### 2.2 Passo a Passo — Primeiro Build do APK

> **Execute apenas quando desejar gerar o APK** (nenhum build é disparado automaticamente):

1. Criar conta gratuita em https://expo.dev (caso ainda não possua).
2. Fazer login via terminal:
   ```bash
   npx eas-cli login
   ```
3. Vincular o projeto à sua conta Expo (isso grava `extra.eas.projectId` em `app.json`):
   ```bash
   npx eas-cli init
   ```
4. Conferir/gerar a chave de assinatura Android (Keystore gerenciada pela Expo) e **fazer backup offline dela**:
   ```bash
   npx eas-cli credentials -p android
   ```
   > **CRÍTICO:** exporte e guarde uma cópia da Keystore e das senhas em local seguro (cofre de senhas / pendrive). Perder essa chave impede atualizar o app por cima de instalações existentes sem desinstalar (o que apagaria os dados locais).
5. Gerar o APK assinado diretamente instalável:
   ```bash
   npm run build:android:apk
   ```
6. Ao concluir, o EAS fornece um **link direto e QR Code** para baixar o arquivo `.apk`.

### 2.3 Hospedagem Gratuita do APK para Usuários

- **Link temporário do EAS Build:** pronto para compartilhar imediatamente após o build.
- **GitHub Releases (recomendado e permanente, gratuito):** crie uma Release (ex.: `v1.0.0`) no repositório `https://github.com/ithlima/TrainPlanAPP`, anexe o arquivo `EvoluSet-1.0.0.apk` e compartilhe o link público de download.

### 2.4 Instruções de Instalação no Android (Usuário Final)

1. Baixe o arquivo `.apk` pelo link oficial do EvoluSet.
2. Toque no arquivo baixado.
3. Se o Android solicitar, ative **"Permitir desta fonte"** / **"Instalar apps desconhecidos"** para o navegador ou gerenciador de arquivos.
4. Confirme a instalação e abra o **EvoluSet**.
5. Todos os dados são armazenados localmente no SQLite do aparelho — sem login, sem internet obrigatória e sem compartilhamento com servidores.

---

## 3. Como Atualizar o APK Sem Perder os Dados dos Usuários

O Android permite atualizar um aplicativo preservando integralmente o banco SQLite local (`acadmarjor.db`) **somente se** estas 3 regras forem respeitadas em toda nova versão:

| Regra obrigatória                                | Valor / Ação                                                  | Consequência se violar                                       |
| :----------------------------------------------- | :------------------------------------------------------------ | :----------------------------------------------------------- |
| **1. Mesmo `android.package` (`applicationId`)** | Manter **sempre** `"com.evoluset.app"`                        | O Android instala como um app separado e os dados não migram |
| **2. Mesma chave de assinatura (Keystore)**      | Manter a mesma Keystore remota no EAS (ou mesmo `.jks` local) | Erro _"App não instalado — pacote em conflito"_              |
| **3. Incrementar `android.versionCode`**         | `1` → `2` → `3` (sempre inteiro maior) + atualizar `version`  | O Android pode recusar a atualização por versão inferior     |
| **4. Nunca renomear `DATABASE_NAME`**            | Manter `'acadmarjor.db'` em `src/database/config.ts`          | O app criaria um banco vazio no lugar do existente           |
| **5. Migrações SQLite aditivas e versionadas**   | Sempre criar `0003_...` incremental, nunca apagar tabelas     | Risco de corrupção ou perda do histórico do usuário          |

### Roteiro de Lançamento de Nova Versão (ex.: `1.0.1`)

1. Orientar usuários (como boa prática) a gerar um backup JSON antes de grandes atualizações.
2. Em `app.json`, atualizar:
   - `"version": "1.0.1"`
   - `"android.versionCode": 2` _(sempre +1)_
   - `"ios.buildNumber": "2"`
3. Executar `npm run validate`.
4. Executar `npm run build:android:apk`.
5. Publicar o novo APK (ex.: `EvoluSet-1.0.1.apk`) em uma nova GitHub Release.
6. O usuário baixa o novo APK e instala **por cima** do anterior (**não desinstalar** o app antigo!). Todos os treinos, modelos, check-ins, calendário e análises continuam intactos.

---

## 4. Distribuição iPhone (iOS) — Web/PWA Independente (Custo Zero)

Para iPhone, **não é necessário** pagar a Apple Developer Program ($99/ano) nem passar pela App Store:

- **URL pública HTTPS (Cloudflare gratuito):** `https://trainplanapp.ithalolima25-05.workers.dev`
- **Sem login, sem backend, sem sincronização:** cada iPhone mantém seu próprio banco SQLite local (`wa-sqlite.wasm` + OPFS) 100% isolado no dispositivo.
- **Funcionamento offline:** após o primeiro carregamento com internet, o Service Worker (`evoluset-pwa-v1.0.0`) armazena a aplicação, a fonte `Big Shoulders Display` e o motor `wa-sqlite.wasm` em cache para funcionamento offline.

### Como Instalar no iPhone (Safari)

1. Abra o link público do **EvoluSet** no **Safari**.
2. Toque no ícone **Compartilhar** (quadrado com seta para cima).
3. Toque em **Adicionar à Tela de Início**.
4. Confirme o nome **EvoluSet** e toque em **Adicionar**.
5. Passe a abrir o app **sempre pelo ícone na Tela de Início** (modo `standalone` em tela cheia e armazenamento mais persistente no iOS).

### Atualização da PWA

A cada `git push origin main`, o Cloudflare publica automaticamente a nova versão estática. Ao reabrir o app com internet, o Service Worker busca o novo `index.html` e limpa os caches de versões anteriores **sem apagar o banco SQLite/OPFS do usuário**.

---

## 5. Backup e Restauração JSON (Obrigatório para Segurança do Usuário)

Como os dados vivem exclusivamente no dispositivo (sem nuvem), o usuário é o único responsável por suas cópias de segurança:

1. Acesse **Perfil → Backup e restauração**.
2. Toque em **Gerar backup JSON**.
   - **No Android nativo:** toque em **Compartilhar JSON** e salve em Downloads, Google Drive pessoal ou envie para si mesmo.
   - **Na Web/PWA (iPhone/PC):** toque em **Baixar arquivo JSON** (gera `evoluset-backup-AAAA-MM-DD.json`).
3. Para restaurar em outro aparelho ou após reinstalação:
   - Selecione o arquivo `.json` (Web) ou cole o conteúdo no campo **Conteúdo JSON do backup**.
   - Toque em **Validar backup** (verifica estrutura, contagens e hash SHA-256).
   - Escolha **Mesclar (sem duplicar)** (recomendado) ou **Substituir tudo** (exige confirmação explícita).
4. **Retrocompatibilidade:** backups antigos exportados com `"app": "AcadMarjor"` são aceitos automaticamente e normalizados na restauração para `EvoluSet`.
5. **Recomendação de frequência:** faça backup **1 vez por semana** (ou após treinos importantes) e **sempre antes** de trocar de celular, limpar dados do navegador ou reinstalar o aplicativo.

---

## 6. Auditoria de Custo Zero e Privacidade

| Componente                | Serviço / Tecnologia                      | Custo | Coleta de dados remotos |
| :------------------------ | :---------------------------------------- | :---- | :---------------------- |
| Banco de dados            | `expo-sqlite` local / `wa-sqlite.wasm`    | R$ 0  | Nenhuma                 |
| Gráficos e análises       | `react-native-svg` + funções puras locais | R$ 0  | Nenhuma                 |
| Fontes e ícones           | Embarcados no bundle (`expo-font` + SVG)  | R$ 0  | Nenhuma                 |
| Hospedagem Web/PWA        | Cloudflare (plano gratuito estático)      | R$ 0  | Apenas ativos estáticos |
| Geração do APK assinado   | Expo EAS Build (plano gratuito)           | R$ 0  | Apenas build na nuvem   |
| Distribuição do APK       | Link EAS / GitHub Releases gratuito       | R$ 0  | Nenhuma                 |
| Autenticação / Backend    | Inexistente                               | R$ 0  | Nenhuma                 |
| Assinatura Apple / Google | Não exigida para APK direto e Web/PWA     | R$ 0  | Nenhuma                 |
