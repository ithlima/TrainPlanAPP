# Spec 009 — Módulo 9: Backup e Portabilidade

- **Status:** Implementada (persistência/serviço na Missão 006 · UI `BackupScreen` e rota `/backup` na Missão 011)
- **Missão:** Missão 002 (especificação) · Missão 006 (serviço/validador) · Missão 011 (UI)
- **Requisitos Relacionados:** `RF-18`, `REQ-BKP-01`..`REQ-BKP-07`, `RNF-01`..`RNF-08`
- **ADRs Relacionados:** `ADR-0001`, `ADR-0002`, `ADR-0003`, `ADR-0004`, `ADR-0005`

## 1. Especificação

- **Objetivo:** Permitir **exportar JSON** (backup completo lossless), **exportar CSV** (quando apropriado para análise em planilhas) e **importar backups JSON** com validação rigorosa, prevenção de duplicações e preservação integral da integridade do banco local — tudo 100% offline e sem nuvem paga.
- **Escopo incluído:**
  - Exportação **JSON versionado** (`app`, `backupVersion`, `schemaVersion`, `exportedAt`, `counts`, `integrityHash`, todas as tabelas de domínio e histórico).
  - Exportação **CSV** analítica (histórico de séries executadas e resumo de sessões/modelos) com UTF-8, escape RFC 4180 e neutralização contra CSV Injection, deixando claro que CSV não restaura o banco.
  - Importação **JSON** com **100% da validação em memória** antes de qualquer escrita.
  - Prévia de importação e deduplicação determinística (modo padrão: **`Mesclar sem duplicar`**; modo opcional: **`Substituir dados atuais`** com dupla confirmação).
  - Gravação em **transação SQLite única** e recomputação segura da `Referência Mais Recente` de cada modelo.
  - Relatório resumo pós-exportação e pós-importação.
- **Fora de escopo:**
  - Sincronização automática em nuvem, armazenamento remoto pago ou backup agendado via servidor.
  - Importação de CSV como substituto de backup completo.
- **Contratos conceituais por camada:**
  - `src/domain/`: envelope `BackupPayload`, validador puro de schema/faixas/referências internas, gerador/verificador de `integrityHash`, gerador de assinatura canônica de deduplicação para check-ins e serializador CSV seguro (RFC 4180 + anti-injection).
  - `src/services/`: `BackupService` (`exportJson`, `exportCsv`, `previewImport`, `importJson`).
  - `src/persistence/`: leitura consistente de snapshot do SQLite para exportação e gravação transacional atômica para importação + recomputação de `template_latest_references`.
  - `app/` e `src/ui/`: tela `Backup e Dados` com ações separadas para JSON e CSV, aviso sobre finalidade do CSV, prévia de duplicados, escolha de modo (`Mesclar` vs `Substituir` com dupla confirmação) e resumo final.

## 2. Requisitos

- Cobertura integral de `REQ-BKP-01` a `REQ-BKP-07` (ver [REQUIREMENTS.md](../REQUIREMENTS.md)).

## 3. Regras de Negócio

- `RN-M09-01` a `RN-M09-06` (ver [BUSINESS_RULES.md](../BUSINESS_RULES.md)).
- **Invariantes verificadas:**
  - Imutabilidade do histórico: no modo `Mesclar`, check-ins existentes nunca são sobrescritos.
  - Isolamento de modelo vs. sessões antigas: snapshots exportados e importados mantêm independência total dos modelos.
  - Separação planejado vs. executado: backup preserva distintamente tabelas planejadas (`template_sets`), referências (`template_latest_references`) e executadas (`session_sets` de sessões `COMPLETED`).
  - Referência Mais Recente: recomputada de forma determinística pelo check-in cronologicamente mais recente após importação.
- **Casos de borda e erros:**
  - JSON malformado/truncado (`ERR-BKP-001`).
  - Aplicação/versão incompatível (`ERR-BKP-002`).
  - `counts` ou `integrityHash` divergente (`ERR-BKP-003`).
  - Foreign key interna quebrada (`ERR-BKP-004`).
  - Falha de espaço/permissão local (`ERR-BKP-005`).
  - Reimportação do mesmo backup (`ERR-BKP-006`): `0` duplicados.
  - Falha SQLite durante escrita (`ERR-INT-001`): rollback integral sem perda de dados prévios.
  - Banco vazio: exporta JSON estruturalmente válido.

## 4. Critérios de Aceitação

- `CA-M09-01` a `CA-M09-07` (em [ACCEPTANCE_CRITERIA.md](../ACCEPTANCE_CRITERIA.md)) e fluxos `FL-13` e `FL-14` (em [USER_FLOWS.md](../USER_FLOWS.md)).

## 5. Testes

| Tipo                       | Escopo Planejado                                      | O que valida                                                                         | Critério / Regra                            |
| :------------------------- | :---------------------------------------------------- | :----------------------------------------------------------------------------------- | :------------------------------------------ |
| Domínio (unitário)         | Validador JSON, hash, deduplicação e serializador CSV | Schema, FK internas, CSV injection, assinatura canônica                              | `RN-M09-01..04`, `ERR-BKP-001..004`         |
| Serviço (integração)       | `BackupService`                                       | Ciclo completo `export -> import`, mesclagem idempotente, recomputação de referência | `CA-M09-01`, `CA-M09-04`, `CA-M09-07`       |
| Persistência / Integridade | Transação SQLite de importação                        | Rollback integral em erro simulado, `Substituir` atômico, preservação de snapshots   | `CA-M09-03`, `CA-M09-05..06`, `ERR-INT-001` |
| Interface (RNTL)           | Tela de Backup e Dados                                | Aviso do CSV, prévia de duplicados, dupla confirmação no modo `Substituir`           | `CA-M09-01..02`, `CA-M09-06`                |
