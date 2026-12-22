# DESIGN_SYSTEM.md — Sistema Visual do AcadMarjor

> **Missão:** Missão 011 — Frontend Definitivo em React Native + Expo
> **Referência visual:** "Ferro, giz e o verde da anilha de 10 kg" (orientada pelo protótipo Lovable em `pixel-perfect-screenshot-main/expo/`).
> **Implementação:** `src/theme/tokens.ts`, `src/theme/ThemeProvider.tsx`, `src/components/ui/`

---

## 1. Paleta Oficial (Tema Claro e Escuro)

| Token                        | Tema Claro            | Tema Escuro           | Uso                                                      |
| :--------------------------- | :-------------------- | :-------------------- | :------------------------------------------------------- |
| `background`                 | `#f5f6f6`             | `#0d0f10`             | Fundo principal das telas                                |
| `surface`                    | `#ffffff`             | `#191c1e`             | Cards, abas e painéis elevados                           |
| `surfaceElevated`            | `#e6e8e9`             | `#24282a`             | Botões secundários e chips inativos                      |
| `surfaceBorder`              | `#dde0e1`             | `#2c3134`             | Bordas e separadores sutis                               |
| `inputBackground`            | `#e9ebec`             | `#24282a`             | Campos de entrada numéricos e texto                      |
| `primary`                    | `#0a7d45`             | `#3edb86`             | Acento verde anilha (ações primárias, checks, aba ativa) |
| `primaryText`                | `#ffffff`             | `#06140c`             | Texto sobre `primary`                                    |
| `accentSoft`                 | `#dcfce7`             | `#0f2d1e`             | Destaque suave de seleção                                |
| `textPrimary`                | `#111415`             | `#f2f4f4`             | Títulos, valores e texto principal                       |
| `textSecondary`              | `#545b5f`             | `#9ea7ab`             | Rótulos, legendas e metadados                            |
| `success` / `successSurface` | `#0a7d45` / `#dcfce7` | `#3edb86` / `#0f2d1e` | Confirmação e estado `Aumentar`                          |
| `warning` / `warningSurface` | `#8a5200` / `#fbefd5` | `#f2b544` / `#3a2c0f` | Atenção, `Reavaliar` e confirmações                      |
| `danger` / `dangerSurface`   | `#c8102e` / `#fee2e2` | `#ff6b61` / `#3b1210` | Erros, remoção e `REPLACE`                               |

### Superfície "Ferro" (`platePalettes`)

Usada no cartão hero do Dashboard (`Próximo treino` / `Treino em andamento`). Permanece escura nos dois temas para destacar imediatamente a ação principal:

- Claro: `surface #15181a`, `ink #f4f6f6`, `muted #a9b1b5`, `line #2e3437`, `accent #3edb86`, `onAccent #06140c`.
- Escuro: `surface #1e2325`, `ink #f4f6f6`, `muted #a9b1b5`, `line #353c40`, `accent #3edb86`, `onAccent #06140c`.

## 2. Tipografia, Espaçamento e Raios

- **Fonte display offline (`fonts`):** `@expo-google-fonts/big-shoulders-display` (`BigShouldersDisplay_700Bold`, `800ExtraBold`, `900Black`) carregada em `src/app/_layout.tsx` via `expo-font` e armazenada em cache pelo Service Worker (`acadmarjor-pwa-v1.1.0`) para uso 100% offline.
- **Largura legível (`readableContentStyle`):** `maxWidth: 640`, `alignSelf: 'center'` em todas as telas para apresentação equilibrada na Web/Desktop e telas grandes.
- **Navegação flutuante (`FloatingTabBar`):** cápsula translúcida com efeito vidro (`blur(24px) saturate(180%)` na Web) + botão circular flutuante `+` para registrar treino rapidamente.
- **Escala tipográfica (`typography`):** `heroNumber: 56`, `titleSize: 30`, `headingSize: 21`, `itemTitleSize: 17`, `bodySize: 15`, `captionSize: 13`, com `tabular-nums` em contadores, cargas e séries.
- **Espaçamento (`spacing`):** `xs: 4`, `sm: 8`, `item: 12`, `md: 16`, `margin: 20`, `lg: 24`, `group: 32`, `xl: 32`, `pause: 48`.
- **Raios (`radii`):** `sm: 10`, `md/control: 14`, `lg/card: 20`, `hero: 26`, `full: 999`, com helper `innerRadius(outer, inset)` para cantos concêntricos.
- **Áreas de toque (`touchTargets`):** mínimo obrigatório `44 pt`, botão regular `48 pt`, botão principal `54 pt`, campo `52 pt`.
- **Elevação (`getCardElevation`):**
  - Claro: anel sutil `rgba(17,20,21,0.08)` + sombra suave (`elevation: 2`).
  - Escuro: borda hairline `rgba(255,255,255,0.10)`.

## 3. Componentes Compartilhados e Ícones

- **Tema em runtime:** `ThemeProvider` (`system | light | dark`), `useTheme()`, `useThemeColors()`, `usePlatePalette()`.
- **Ícones nativos (`react-native-svg`):** `AppIcon` (`home`, `calendar`, `dumbbell`, `history`, `settings`, `chart`, `plus`, `play`, `check`, `chevronRight`, `chevronLeft`, `backup`, `list`, `alert`, `sun`, `moon`, `trash`, `edit`, `close`, `arrowUp`, `arrowDown`, `minus`, `refresh`).
- **Primitivos UI (`src/components/ui/`):** `AppButton` (`primary | secondary | danger | ghost | plate`, tipografia `BigShouldersDisplay` uppercase), `AppCard`, `AppInput`, `ChipSelector`, `DateBlock`, `EmptyState`, `Figure`, `FloatingTabBar`, `ScreenHeader`, `SegmentedControl`, `SetTokens`, `StatusPill`, `WeekStrip` e `BrandMarkSvg`.

## 4. Estados Visuais Obrigatórios

Todas as telas com dados reais tratam explicitamente:

- **Carregamento:** `ActivityIndicator` com mensagem explicativa.
- **Erro recuperável:** banner `dangerSurface` com `accessibilityRole="alert"` e ação de tentar novamente.
- **Estado vazio / ausência de histórico:** `EmptyState` informativo sem dados fictícios.
- **Sucesso:** feedback visual em `successSurface` e `StatusPill`.
- **Dados insuficientes:** estado dedicado `Dados insuficientes` na análise de progressão (`< 3` sessões comparáveis).
