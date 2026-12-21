# TRACEABILITY_MATRIX — Matriz de Rastreabilidade Bidirecional

> **Projeto:** AcadMarjor
> **Missão:** Missão 002 (Especificação Funcional Completa — Módulos 1 a 9)
> **Status:** Aprovado para especificação (100% dos requisitos mapeados; nenhum código implementado)

---

## 1. Matriz Completa por Módulo

| Módulo                           | Spec SDD                                                                     | Requisitos Macro (`PRODUCT_SPEC`)                         | Requisitos Granulares (`REQUIREMENTS`) | User Stories (`USER_STORIES`) | Regras de Negócio (`BUSINESS_RULES`)                     | Fluxos (`USER_FLOWS`)     | Critérios (`ACCEPTANCE_CRITERIA`) | Camadas & Portões Harness                                     |
| :------------------------------- | :--------------------------------------------------------------------------- | :-------------------------------------------------------- | :------------------------------------- | :---------------------------- | :------------------------------------------------------- | :------------------------ | :-------------------------------- | :------------------------------------------------------------ |
| **MOD-01 — Exercícios**          | [001-modulo-exercicios.md](./specs/001-modulo-exercicios.md)                 | `RF-01`, `RF-14`, `RNF-01..08`                            | `REQ-EX-01`..`REQ-EX-09`               | `US-01.1`..`US-01.5`          | `RN-GLB-01`, `RN-GLB-08`, `RN-M01-01`..`07`              | `FL-01`, `FL-03`          | `CA-M01-01`..`08`                 | `UI`, `Services`, `Domain`, `Persistence` · Portões 1–6       |
| **MOD-02 — Criação de Modelos**  | [002-modulo-criacao-modelos.md](./specs/002-modulo-criacao-modelos.md)       | `RF-02`..`RF-08`, `RNF-01..08`                            | `REQ-CM-01`..`REQ-CM-12`               | `US-02.1`..`US-02.5`          | `RN-GLB-02`, `RN-GLB-05..08`, `RN-M02-01`..`09`          | `FL-02`, `FL-03`, `FL-04` | `CA-M02-01`..`08`                 | `UI`, `Services`, `Domain`, `Persistence` · Portões 1–6       |
| **MOD-03 — Modelos Salvos**      | [003-modulo-modelos-salvos.md](./specs/003-modulo-modelos-salvos.md)         | `RF-02`, `RF-08`, `RF-09`, `RF-13`, `RF-14`, `RNF-01..08` | `REQ-MS-01`..`REQ-MS-08`               | `US-03.1`..`US-03.5`          | `RN-GLB-01..03`, `RN-M03-01`..`05`                       | `FL-05`                   | `CA-M03-01`..`06`                 | `UI`, `Services`, `Domain`, `Persistence` · Portões 1–6       |
| **MOD-04 — Registro de Treinos** | [004-modulo-registro-treinos.md](./specs/004-modulo-registro-treinos.md)     | `RF-09`, `RF-10`, `RF-13`, `RNF-01..08`                   | `REQ-RT-01`..`REQ-RT-05`               | `US-04.1`..`US-04.3`          | `RN-GLB-02..03`, `RN-M04-01`..`04`                       | `FL-06`, `FL-07`          | `CA-M04-01`..`05`                 | `UI`, `Services`, `Domain`, `Persistence` · Portões 1–6       |
| **MOD-05 — Execução**            | [005-modulo-execucao-sessao.md](./specs/005-modulo-execucao-sessao.md)       | `RF-11`, `RNF-01..08`                                     | `REQ-EXS-01`..`REQ-EXS-06`             | `US-05.1`..`US-05.4`          | `RN-GLB-02..03`, `RN-GLB-05`, `RN-M05-01`..`05`          | `FL-08`                   | `CA-M05-01`..`06`                 | `UI`, `Services`, `Domain`, `Persistence` · Portões 1–6       |
| **MOD-06 — Check-in**            | [006-modulo-checkin.md](./specs/006-modulo-checkin.md)                       | `RF-12`, `RF-13`, `RF-14`, `RNF-01..08`                   | `REQ-CHK-01`..`REQ-CHK-07`             | `US-06.1`..`US-06.3`          | `RN-GLB-01..06`, `RN-M06-01`..`06`                       | `FL-09`                   | `CA-M06-01`..`07`                 | `UI`, `Services`, `Domain`, `Persistence` · Portões 1–6       |
| **MOD-07 — Calendário**          | [007-modulo-calendario.md](./specs/007-modulo-calendario.md)                 | `RF-14`, `RF-17`, `RNF-01..08`                            | `REQ-CAL-01`..`REQ-CAL-07`             | `US-07.1`..`US-07.3`          | `RN-GLB-01`, `RN-GLB-03`, `RN-M07-01`..`07`              | `FL-10`, `FL-11`          | `CA-M07-01`..`06`                 | `UI`, `Services`, `Domain`, `Persistence` · Portões 1–6       |
| **MOD-08 — Análise**             | [008-modulo-analise-desempenho.md](./specs/008-modulo-analise-desempenho.md) | `RF-15`, `RF-16`, `RNF-01..08`                            | `REQ-ANA-01`..`REQ-ANA-07`             | `US-08.1`..`US-08.3`          | `RN-GLB-03`, `RN-GLB-08`, `RN-M08-01`..`05`              | `FL-12`                   | `CA-M08-01`..`06`                 | `UI` (SVG), `Services`, `Domain`, `Persistence` · Portões 1–6 |
| **MOD-09 — Backup**              | [009-modulo-backup.md](./specs/009-modulo-backup.md)                         | `RF-18`, `RNF-01..08`                                     | `REQ-BKP-01`..`REQ-BKP-07`             | `US-09.1`..`US-09.4`          | `RN-GLB-01`, `RN-GLB-06`, `RN-GLB-08`, `RN-M09-01`..`06` | `FL-13`, `FL-14`          | `CA-M09-01`..`07`                 | `UI`, `Services`, `Domain`, `Persistence` · Portões 1–6       |

---

## 2. Cobertura dos Requisitos Macro (`RF-01` a `RF-18`)

| Requisito Macro                                           | Módulos / Specs que Atendem                                            | Status de Especificação |
| :-------------------------------------------------------- | :--------------------------------------------------------------------- | :---------------------- |
| `RF-01` Criar exercícios                                  | `MOD-01` (`001`)                                                       | Especificado            |
| `RF-02` Criar modelos de treino                           | `MOD-02` (`002`), `MOD-03` (`003`)                                     | Especificado            |
| `RF-03` Montar treinos por formulário                     | `MOD-02` (`002`), `MOD-01` (`001`)                                     | Especificado            |
| `RF-04` Adicionar quantos exercícios desejar              | `MOD-02` (`002`)                                                       | Especificado            |
| `RF-05` Configurar séries individualmente                 | `MOD-02` (`002`)                                                       | Especificado            |
| `RF-06` Configurar repetições individualmente             | `MOD-02` (`002`)                                                       | Especificado            |
| `RF-07` Configurar cargas individualmente                 | `MOD-02` (`002`)                                                       | Especificado            |
| `RF-08` Salvar modelos                                    | `MOD-02` (`002`), `MOD-03` (`003`)                                     | Especificado            |
| `RF-09` Reutilizar modelos                                | `MOD-03` (`003`), `MOD-04` (`004`)                                     | Especificado            |
| `RF-10` Registrar treinos do zero                         | `MOD-04` (`004`)                                                       | Especificado            |
| `RF-11` Alterar cargas e repetições durante execução      | `MOD-05` (`005`)                                                       | Especificado            |
| `RF-12` Concluir sessões (Check-in)                       | `MOD-06` (`006`)                                                       | Especificado            |
| `RF-13` Atualizar automaticamente referências dos modelos | `MOD-03` (`003`), `MOD-04` (`004`), `MOD-06` (`006`)                   | Especificado            |
| `RF-14` Consultar histórico                               | `MOD-01` (`001`), `MOD-03` (`003`), `MOD-06` (`006`), `MOD-07` (`007`) | Especificado            |
| `RF-15` Visualizar gráficos                               | `MOD-08` (`008`)                                                       | Especificado            |
| `RF-16` Receber análises de desempenho                    | `MOD-08` (`008`)                                                       | Especificado            |
| `RF-17` Organizar os modelos no calendário                | `MOD-07` (`007`)                                                       | Especificado            |
| `RF-18` Exportar e importar backups                       | `MOD-09` (`009`)                                                       | Especificado            |

---

## 3. Verificação das Invariantes Globais e ADRs

| Invariante / ADR                                       | Módulos onde é Verificada                                  | Testes Planejados (Portão 5 do Harness)                            |
| :----------------------------------------------------- | :--------------------------------------------------------- | :----------------------------------------------------------------- |
| `ADR-0001` Custo Zero & Offline-First                  | `MOD-01` a `MOD-09`                                        | Execução sem rede e auditoria de dependências                      |
| `ADR-0002` Stack Expo SDK 58 + TS strict               | `MOD-01` a `MOD-09`                                        | `tsc --noEmit`, `expo-doctor`, RNTL                                |
| `ADR-0003` Arquitetura em 4 camadas                    | `MOD-01` a `MOD-09`                                        | Regras de lint de fronteiras entre camadas                         |
| `ADR-0004` Imutabilidade do histórico                  | `MOD-01`, `MOD-03`, `MOD-06`, `MOD-07`, `MOD-09`           | Bloqueio de sobrescrita pós-check-in e snapshots intactos          |
| `ADR-0004` Edição de modelo não altera sessões antigas | `MOD-02`, `MOD-03`, `MOD-05`, `MOD-06`                     | Editar/arquivar modelo e validar histórico anterior byte a byte    |
| `ADR-0004` Planejado ≠ Executado                       | `MOD-02`, `MOD-03`, `MOD-04`, `MOD-05`, `MOD-07`, `MOD-08` | Sessão `IN_PROGRESS` e agendamentos ausentes de gráficos/histórico |
| `ADR-0004` Referência atualiza só no Check-in          | `MOD-04`, `MOD-05`, `MOD-06`, `MOD-09`                     | Check-in atômico, rollback simulado e check-in retroativo          |

---

## 4. Resumo Quantitativo de Cobertura

- **Módulos especificados:** `9 / 9` (`MOD-01` a `MOD-09`)
- **Especificações SDD individuais:** `9 / 9` (`docs/specs/001` a `009`)
- **Requisitos macro cobertos:** `18 / 18` (`RF-01` a `RF-18`) + `8` RNFs (`RNF-01` a `RNF-08`)
- **Requisitos granulares mapeados:** `68` (`REQ-EX`, `REQ-CM`, `REQ-MS`, `REQ-RT`, `REQ-EXS`, `REQ-CHK`, `REQ-CAL`, `REQ-ANA`, `REQ-BKP`)
- **User Stories:** `35` (`US-01.1` a `US-09.4`)
- **Fluxos de Usuário com Given/When/Then:** `14` (`FL-01` a `FL-14`)
- **Critérios de Aceitação consolidados:** `59` (`CA-M01-01` a `CA-M09-07`)
- **Códigos de erro padronizados:** `25` (`ERR-VAL-*`, `ERR-DOM-*`, `ERR-INT-*`, `ERR-BKP-*`)
