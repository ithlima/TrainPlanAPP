# ADR-0002: Stack Mobile — React Native, TypeScript Strict e Expo SDK 58

- **Status:** Aceito
- **Data:** 2026-12-21

## Contexto

O AcadMarjor precisa atender múltiplas plataformas móveis (iOS e Android) com uma única base de código gratuita, fortemente tipada, testável em ambiente local e com persistência relacional robusta e gráficos vetoriais sem custos de licença.

## Decisão

Adotar a seguinte stack oficial:

- **React Native** (`0.88`, fornecido pelo Expo SDK 58)
- **TypeScript** em modo **`strict`** (`strict: true`, proibição de `any`)
- **Expo SDK 58 estável** (`expo@^58.0.0`, React `19.3.0`, Node `>=22.13.x`) — versão estável oficial verificada em 21/12/2026 (SDK 59 ainda em beta público). Caso esta especificação seja revisada no futuro, revalidar oficialmente a versão estável vigente antes de qualquer upgrade.
- **Expo Router** para navegação declarativa baseada em arquivos.
- **SQLite** embarcado via **`expo-sqlite`** para persistência offline transacional.
- **React Native SVG** (`react-native-svg`) para renderização vetorial nativa de gráficos offline.
- **Jest** e **React Native Testing Library** para testes automatizados.
- **Git** para versionamento do repositório.

## Consequências

- **Positivas:** ferramental 100% open source e gratuito, suporte oficial integrado entre Expo SDK 58, `expo-router`, `expo-sqlite` e `react-native-svg`, alta produtividade multiplataforma e forte garantia de tipo.
- **Compromissos:** atualizações de dependências nativas devem sempre respeitar a matriz do Expo SDK via `npx expo install`; mudanças futuras de SDK exigirão verificação prévia de compatibilidade e novo ADR se houver impacto arquitetural.
