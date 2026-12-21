---
trigger: always_on
description: Fronteiras arquiteturais entre UI, Domínio, Serviços e Persistência e invariantes de integridade de dados.
---

# Regra 02 — Arquitetura em Camadas e Integridade de Dados

## Fronteiras de Camadas

- **Interface (`app/` e `src/ui/`):** apenas apresentação, navegação Expo Router, formulários e gráficos SVG. **Proibido:** regras de negócio e qualquer import de `expo-sqlite`.
- **Domínio (`src/domain/`):** entidades, value objects, validações, cálculos puros e contratos (interfaces) de repositórios. **Proibido:** importar React, React Native, Expo ou SQLite.
- **Serviços (`src/services/`):** orquestração de casos de uso, transações atômicas, snapshots, analytics e backup. **Proibido:** SQL inline e componentes de UI.
- **Persistência (`src/persistence/`):** única camada autorizada a acessar `expo-sqlite`, executar migrações SQL versionadas e implementar os repositórios.

## Invariantes Inegociáveis de Dados

1. **Nenhum histórico pode ser sobrescrito:** sessões concluídas (com Check-in) são imutáveis.
2. **Nenhuma alteração de modelo pode alterar sessões antigas:** sessões preservam snapshots próprios de exercícios e séries.
3. **Planejado ≠ Executado:** metas de modelos e pré-preenchimentos da Referência Mais Recente nunca podem ser confundidos com resultados executados nem incluídos em gráficos/análises antes do Check-in.
4. **Atualização da Referência Mais Recente:** ocorre somente dentro da transação atômica de Check-in de uma sessão vinculada ao modelo.
5. **Tipagem estrita:** TypeScript `strict: true` obrigatório; uso de `any` é proibido.
