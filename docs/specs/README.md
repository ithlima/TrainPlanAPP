# Especificações SDD (`docs/specs/`)

Este diretório armazena as especificações individuais de cada funcionalidade desenvolvidas segundo **Spec-Driven Development (SDD)**.

## Convenção de Nomes

- Formato: `NNN-slug-da-funcionalidade.md` (ex.: `001-cadastro-exercicios.md`, `002-modelos-treino.md`).
- Numeração sequencial de 3 dígitos conforme ordem de especificação.

## Seções Obrigatórias em Toda Spec

Conforme definido na skill [sdd](../../.agents/skills/sdd/SKILL.md), nenhuma funcionalidade pode ser implementada sem possuir:

1. **Especificação** (contexto, objetivo, escopo, fora de escopo e contratos entre camadas).
2. **Requisitos** (referência explícita aos IDs `RF-*` e `RNF-*` de [PRODUCT_SPEC.md](../PRODUCT_SPEC.md)).
3. **Regras de Negócio** (incluindo invariantes de imutabilidade, isolamento de modelos e separação planejado vs. executado).
4. **Critérios de Aceitação** (cenários verificáveis no formato Dado / Quando / Então).
5. **Testes** (matriz de testes de domínio, serviços, persistência/integridade e interface).

## Índice de Especificações (Missão 002)

| Spec                                      | Módulo   | Título                 | Status                                |
| :---------------------------------------- | :------- | :--------------------- | :------------------------------------ |
| [001](./001-modulo-exercicios.md)         | `MOD-01` | Exercícios             | Aprovada (Especificada na Missão 002) |
| [002](./002-modulo-criacao-modelos.md)    | `MOD-02` | Criação de Modelos     | Aprovada (Especificada na Missão 002) |
| [003](./003-modulo-modelos-salvos.md)     | `MOD-03` | Modelos Salvos         | Aprovada (Especificada na Missão 002) |
| [004](./004-modulo-registro-treinos.md)   | `MOD-04` | Registro de Treinos    | Aprovada (Especificada na Missão 002) |
| [005](./005-modulo-execucao-sessao.md)    | `MOD-05` | Execução de Sessão     | Aprovada (Especificada na Missão 002) |
| [006](./006-modulo-checkin.md)            | `MOD-06` | Check-in               | Aprovada (Especificada na Missão 002) |
| [007](./007-modulo-calendario.md)         | `MOD-07` | Calendário             | Aprovada (Especificada na Missão 002) |
| [008](./008-modulo-analise-desempenho.md) | `MOD-08` | Análise de Desempenho  | Aprovada (Especificada na Missão 002) |
| [009](./009-modulo-backup.md)             | `MOD-09` | Backup e Portabilidade | Aprovada (Especificada na Missão 002) |

> **Observação:** Nenhuma especificação acima foi implementada em código ainda. A Missão 002 foi exclusivamente de especificação.
