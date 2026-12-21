---
name: sdd
description: >-
  Define como criar, revisar e validar especificações de funcionalidades seguindo Spec-Driven Development (SDD) no AcadMarjor. Use sempre antes de implementar qualquer nova funcionalidade, alterar regras de negócio ou revisar docs/specs/.
---

# Skill: Spec-Driven Development (SDD) — AcadMarjor

## Quando Usar

Ative esta skill antes de:

- Iniciar qualquer funcionalidade mapeada em `docs/PRODUCT_SPEC.md` (`RF-01` a `RF-18`).
- Modificar regras de negócio, invariantes de dados ou contratos entre camadas.
- Criar ou atualizar documentos em `docs/specs/`.

## Fluxo Obrigatório

1. **Ler o Contexto**
   - Verifique `PROJECT_STATUS.md`, `docs/APP_CONTEXT.md`, `docs/PRODUCT_SPEC.md` e os ADRs em `docs/decisions/`.
   - Confirme que o requisito não viola o Custo Zero, a operação 100% offline nem o anti-escopo (ex.: sem geração automática de fichas).

2. **Criar a Especificação em `docs/specs/<NNN>-<slug>.md`**
   - Numere sequencialmente com 3 dígitos (`001-`, `002-`, ...).
   - Inclua **obrigatoriamente** todas as 5 seções do template abaixo.

3. **Revisar Invariantes e Fronteiras**
   - Confirme explicitamente o impacto em:
     - Imutabilidade do histórico.
     - Isolamento entre edições de modelo e sessões antigas.
     - Separação estrita entre resultado planejado/sugerido e executado.
     - Atualização da Referência Mais Recente apenas no Check-in.
   - Mapeie o que pertence a cada camada (`UI`, `Serviços`, `Domínio`, `Persistência`).

4. **Somente Então Implementar**
   - Nenhum código de produção deve ser escrito antes da spec estar completa e coerente.
   - Durante a implementação, mantenha rastreabilidade direta: cada regra `RN-*` e critério `CA-*` deve mapear para pelo menos um teste automatizado.

5. **Validar Pós-Implementação**
   - Confirme que todos os critérios de aceitação e casos de teste da spec foram atendidos e verificados via skill `harness`.
   - Atualize o status da spec para `Implementada` e registre em `PROJECT_STATUS.md` e `CHANGELOG.md`.

## Template Oficial (`docs/specs/NNN-slug.md`)

```markdown
# Spec NNN — <Nome da Funcionalidade>

- **Status:** Rascunho | Aprovada | Implementada
- **Missão:** Missão XXX
- **Requisitos Relacionados:** RF-XX, RNF-XX
- **ADRs Relacionados:** ADR-0001, ADR-0003, ADR-0004

## 1. Especificação

- **Objetivo:** ...
- **Escopo incluído:** ...
- **Fora de escopo:** ...
- **Contratos por camada:**
  - `src/domain/`: entidades, value objects, validações e interfaces de repositório.
  - `src/services/`: casos de uso e fronteiras transacionais.
  - `src/persistence/`: tabelas/migrações SQLite e repositórios concretos.
  - `app/` e `src/ui/`: rotas, componentes, estados e acessibilidade.

## 2. Requisitos

- Liste os requisitos funcionais (`RF-*`) e não-funcionais (`RNF-*`) cobertos.

## 3. Regras de Negócio

- `RN-XX`: ...
- **Invariantes verificadas:**
  - Imutabilidade do histórico: ...
  - Isolamento de modelo vs. sessões antigas: ...
  - Separação planejado vs. executado: ...
  - Referência Mais Recente (atualizada apenas no Check-in): ...
- **Casos de borda:** (ex.: lista vazia, carga zero/decimal, falha no meio da transação, exclusão de modelo referenciado).

## 4. Critérios de Aceitação

- **CA-01:** Dado ..., quando ..., então ...
- **CA-02:** Dado ..., quando ..., então ...

## 5. Testes

| Tipo                       | Arquivo / Escopo Planejado | O que valida | Critério/Regra |
| :------------------------- | :------------------------- | :----------- | :------------- |
| Domínio (unitário)         | `...`                      | ...          | RN-XX          |
| Serviço (integração)       | `...`                      | ...          | CA-01          |
| Persistência / Integridade | `...`                      | ...          | Invariantes    |
| Interface (RNTL)           | `...`                      | ...          | CA-02          |
```
