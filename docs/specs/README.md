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

## Estado Atual
Nenhuma especificação de funcionalidade foi criada ainda — a Missão 001 estabeleceu apenas a fundação arquitetural, documental e de governança. As specs serão criadas nas missões correspondentes.
