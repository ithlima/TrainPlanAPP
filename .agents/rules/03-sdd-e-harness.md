---
trigger: always_on
description: Obrigatoriedade de Spec-Driven Development (SDD) e dos 6 portões do Harness Engineering no AcadMarjor.
---

# Regra 03 — SDD e Harness Engineering

## Spec-Driven Development (SDD)

Toda funcionalidade deve possuir, antes da implementação, uma spec em `docs/specs/<NNN>-<slug>.md` com os 5 elementos obrigatórios:

1. **Especificação** (escopo, fora de escopo e contratos por camada).
2. **Requisitos** (rastreáveis a `RF-*` e `RNF-*`).
3. **Regras de Negócio** (incluindo invariantes de dados e casos de borda).
4. **Critérios de Aceitação** (cenários Dado / Quando / Então).
5. **Testes** (plano automatizado de domínio, serviços, persistência/integridade e UI).

## Harness Engineering

Nenhuma implementação é considerada concluída sem aprovação nos 6 portões verificáveis (detalhados em `.agents/skills/harness/SKILL.md`):

1. **Formatação**
2. **Lint** (incluindo respeito às fronteiras de camadas)
3. **Tipagem** (`tsc --noEmit` com `strict: true`)
4. **Testes** (Jest + React Native Testing Library)
5. **Integridade dos Dados** (foreign keys, migrations, imutabilidade, isolamento de modelos, planejado vs. executado, atomicidade)
6. **Compatibilidade Mobile** (Expo SDK 58, Android/iOS, Hermes e operação offline)

> É proibido desativar checks, silenciar erros de tipo com `any`/`@ts-ignore` ou pular testes para fazer o Harness passar.
