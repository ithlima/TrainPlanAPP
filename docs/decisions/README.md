# Decisões Arquiteturais (ADRs)

Este diretório registra as **Architecture Decision Records (ADRs)** do projeto **AcadMarjor**, documentando decisões técnicas e de produto importantes, seus motivos e suas consequências.

## Índice de ADRs

| ADR | Título | Status | Data |
| :--- | :--- | :--- | :--- |
| [0001](./0001-custo-zero-e-operacao-offline-first.md) | Custo Zero e Operação 100% Offline-First | Aceito | 2026-12-21 |
| [0002](./0002-stack-mobile-expo-sdk-58-typescript-strict.md) | Stack Mobile: React Native, TypeScript Strict e Expo SDK 58 | Aceito | 2026-12-21 |
| [0003](./0003-arquitetura-em-camadas-e-repositorios-sqlite.md) | Arquitetura em Camadas e Repositórios Isolando SQLite | Aceito | 2026-12-21 |
| [0004](./0004-imutabilidade-do-historico-e-separacao-planejado-vs-executado.md) | Imutabilidade do Histórico e Separação Planejado vs. Executado | Aceito | 2026-12-21 |
| [0005](./0005-governanca-sdd-harness-e-missoes.md) | Governança via SDD, Harness Engineering e Missões | Aceito | 2026-12-21 |

## Como Criar um Novo ADR

1. Use numeração sequencial de 4 dígitos: `NNNN-titulo-em-kebab-case.md`.
2. Não apague nem reescreva ADRs antigos; quando uma decisão mudar, crie um novo ADR marcando o anterior como `Substituído por ADR-NNNN`.
3. Atualize a tabela de índice acima.

## Template Padrão

```markdown
# ADR-NNNN: Título da Decisão

- **Status:** Proposto | Aceito | Substituído por ADR-XXXX
- **Data:** AAAA-MM-DD
- **Contexto:** Qual problema, restrição ou força motivou a decisão.
- **Decisão:** O que foi decidido de forma clara e objetiva.
- **Consequências:** Impactos positivos, limitações e compromissos assumidos.
```
