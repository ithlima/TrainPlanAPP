---
trigger: always_on
description: Protocolo de leitura de contexto persistente, escopo estrito por missão e atualização de status no AcadMarjor.
---

# Regra 00 — Contexto Persistente e Execução por Missões

1. **Leitura obrigatória antes de agir:** leia `PROJECT_STATUS.md`, `docs/APP_CONTEXT.md`, `docs/PRODUCT_SPEC.md` e `docs/decisions/README.md` (além da spec em `docs/specs/` quando aplicável).
2. **Escopo fechado por missão:** entregue exclusivamente o que a missão atual pede. É proibido antecipar telas, schema SQLite, instalação de pacotes ou features não solicitadas.
3. **Preservação do repositório:** nunca destrua, sobrescreva ou reverta arquivos existentes sem instrução explícita. Verifique `git status` antes de mudanças relevantes.
4. **Fechamento obrigatório:** ao concluir cada missão, atualize `PROJECT_STATUS.md` e `CHANGELOG.md`, mantendo rastreabilidade com os IDs de requisitos (`RF-*`, `RNF-*`) e ADRs.
5. **Idioma:** escreva documentação, comentários de negócio e respostas finais em Português (pt-BR).
