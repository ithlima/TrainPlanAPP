# BUSINESS_RULES — Regras de Negócio, Casos Extremos e Erros

> **Projeto:** AcadMarjor
> **Missão:** Missão 002 (Especificação Funcional Completa — Módulos 1 a 9)
> **Status:** Aprovado para especificação (nenhum código implementado)
> **Documentos relacionados:** [REQUIREMENTS.md](./REQUIREMENTS.md) · [ACCEPTANCE_CRITERIA.md](./ACCEPTANCE_CRITERIA.md) · [USER_FLOWS.md](./USER_FLOWS.md) · [ADR-0004](./decisions/0004-imutabilidade-do-historico-e-separacao-planejado-vs-executado.md)

---

## 1. Invariantes e Regras Globais (`RN-GLB`)

| ID          | Regra                                        | Definição Objetiva                                                                                                                                                                                                                                                |
| :---------- | :------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `RN-GLB-01` | Imutabilidade do Histórico                   | Nenhuma sessão com status `COMPLETED` (após Check-in) pode ter seus exercícios, séries, cargas, repetições, data ou horário sobrescritos por novas sessões ou edições de modelo.                                                                                  |
| `RN-GLB-02` | Isolamento de Modelos por Snapshot           | Editar título, ordem, exercícios, séries, repetições ou cargas de um modelo (ou arquivá-lo) **nunca** altera sessões já iniciadas (`IN_PROGRESS`) ou concluídas (`COMPLETED`).                                                                                    |
| `RN-GLB-03` | Separação Planejado vs. Executado            | Metas de modelos (`plannedReps`, `plannedLoad`) e valores pré-preenchidos da `Referência Mais Recente` nunca são contabilizados no Histórico, no Calendário de realizados, nos Gráficos ou nas Análises até que a série seja executada e consolidada no Check-in. |
| `RN-GLB-04` | Atualização da Referência Apenas no Check-in | A `Referência Mais Recente` de um modelo só é atualizada dentro da transação atômica do Check-in de uma sessão vinculada a esse modelo (`sourceTemplateId != null`) e apenas se o Check-in for cronologicamente mais recente que a referência atual.              |
| `RN-GLB-05` | Individualidade da Série                     | Cada série possui identidade e posição próprias. Alterar carga ou repetições de uma série nunca altera automaticamente outras séries do mesmo exercício.                                                                                                          |
| `RN-GLB-06` | Atomicidade Transacional                     | Operações compostas — salvar modelo completo, concluir Check-in e importar backup — devem executar em transação SQLite única (ou confirma tudo, ou reverte tudo).                                                                                                 |
| `RN-GLB-07` | Autoria Manual                               | O aplicativo nunca cria fichas nem prescreve exercícios/cargas automaticamente; pré-preenchimentos usam exclusivamente dados definidos ou executados pelo próprio usuário.                                                                                        |
| `RN-GLB-08` | Custo Zero e Offline-First                   | Nenhuma regra de negócio, cálculo, validação ou exportação/importação pode depender de rede, API comercial ou serviço pago.                                                                                                                                       |

---

## 2. Regras de Negócio por Módulo

### Módulo 1 — Exercícios (`RN-M01`)

- **`RN-M01-01` (Nome obrigatório e normalizado):** o nome do exercício deve ter entre 2 e 80 caracteres após `trim()`. Duplicidade é verificada entre exercícios `ACTIVE` ignorando maiúsculas/minúsculas, espaços extras e acentos (ex.: `"Supino Reto"` e `"supino reto"` são equivalentes).
- **`RN-M01-02` (Catálogo aberto):** grupo muscular e equipamento oferecem sugestões rápidas, mas aceitam texto livre personalizado (2–50 caracteres). Não existe obrigação de escolher apenas de lista fechada.
- **`RN-M01-03` (Modalidade de carga explícita):** todo exercício deve declarar uma modalidade:
  - `EXTERNAL_TOTAL` (Carga Externa Total — ex.: barra, máquina, leg press)
  - `EXTERNAL_UNILATERAL` (Carga Unilateral / Por Lado — ex.: halteres por mão, búlgaro por lado)
  - `BODYWEIGHT` (Peso Corporal — carga `0` válida)
  - `BODYWEIGHT_PLUS_LOAD` (Peso Corporal + Carga Adicional — carga adicional `>= 0`)
  - `ASSISTED` (Assistido / Contrapeso — valor de assistência `>= 0`)
- **`RN-M01-04` (Unidade padrão):** cada exercício define unidade padrão (`kg` ou `lb`), herdada por padrão ao adicioná-lo em novos modelos ou sessões.
- **`RN-M01-05` (Arquivamento sem exclusão destrutiva):** exercícios vinculados a modelos ou sessões históricas nunca sofrem exclusão física. Arquivar (`ARCHIVED`) remove-os dos seletores padrão sem quebrar histórico ou modelos existentes.
- **`RN-M01-06` (Reativação):** exercícios arquivados podem ser desarquivados (`ACTIVE`), desde que não colidam por nome equivalente com outro exercício já ativo.
- **`RN-M01-07` (Cadastro inline):** ao cadastrar um exercício inline durante a montagem de modelo ou sessão, aplicam-se exatamente as mesmas validações de `RN-M01-01` a `RN-M01-04`.

### Módulo 2 — Criação de Modelos (`RN-M02`)

- **`RN-M02-01` (Título obrigatório):** `"Título do treino"` é obrigatório para salvar como `ACTIVE` (2–100 caracteres após `trim()`). No modo `DRAFT` (rascunho), pode ficar vazio temporariamente ou com título provisório `"Rascunho sem título"`.
- **`RN-M02-02` (Mínimo estrutural para `ACTIVE`):** exige pelo menos **1 exercício** e, para cada exercício, pelo menos **1 série** válida.
- **`RN-M02-03` (Validação de repetições):** `plannedReps` deve ser número **inteiro estritamente positivo (`>= 1` e `<= 999`)**. Decimais, zero, negativos ou texto não numérico são rejeitados.
- **`RN-M02-04` (Validação de carga):** `plannedLoad` deve ser número **decimal não negativo (`>= 0` e `<= 2000`)**. Aceita `,` ou `.` na digitação e normaliza com até 2 casas decimais.
- **`RN-M02-05` (Unidade identificável):** toda série exibe e armazena explicitamente sua unidade (`kg` ou `lb`), inicializada com a unidade padrão do exercício.
- **`RN-M02-06` (Heterogeneidade e ordem):** não há limite fixo artificial de exercícios nem de séries. Exercícios diferentes podem ter quantidades distintas de séries, e séries do mesmo exercício podem ter cargas e repetições distintas.
- **`RN-M02-07` (Renumeracão contínua):** ao adicionar, remover ou reordenar exercícios ou séries, as posições são sempre renumeradas continuamente (`1..N` para exercícios e `1..M` para séries) mantendo integridade da ordem.
- **`RN-M02-08` (Rascunho seguro):** salvar como `DRAFT` persiste o estado atual localmente no SQLite sem exigir completude, permitindo fechar o app e retomar sem perda de dados.
- **`RN-M02-09` (Duplicação de exercício no mesmo modelo):** o usuário pode adicionar o mesmo exercício mais de uma vez em posições distintas (ex.: variação ou bloco diferente), pois cada item do modelo possui `templateExerciseId` próprio.

### Módulo 3 — Modelos Salvos (`RN-M03`)

- **`RN-M03-01` (Separação de visões):** modelos são classificados em `ACTIVE`, `DRAFT` e `ARCHIVED`, garantindo que apenas `ACTIVE` apareçam no seletor principal de início de treino.
- **`RN-M03-02` (Edição isolada):** editar um modelo ativo nunca modifica sessões antigas nem sessões `IN_PROGRESS`. Se o usuário adicionar/remover exercícios ou séries em um modelo existente, o vínculo da `Referência Mais Recente` preserva correspondência apenas para itens/posições compatíveis e não altera o histórico.
- **`RN-M03-03` (Duplicação limpa):** duplicar um modelo cria nova ficha `ACTIVE` com novos UUIDs, sufixo padrão `(cópia)` e **sem** histórico ou `Referência Mais Recente` vinculada.
- **`RN-M03-04` (Arquivamento de modelo):** arquivar remove o modelo dos seletores de novo treino e encerra futuras ocorrências recorrentes no calendário (mantendo agendamentos passados e histórico intactos).
- **`RN-M03-05` (Exibição transparente dos últimos resultados):** a visualização de últimos resultados do modelo mostra lado a lado a referência mais recente executada (com data do check-in) e os valores planejados originais do modelo, sem misturá-los.

### Módulo 4 — Registro de Treinos (`RN-M04`)

- **`RN-M04-01` (Dois caminhos explícitos):**
  - **Opção A (`Adicionar novo treino`):** cria sessão `IN_PROGRESS` sem modelo (`sourceTemplateId = null`), iniciando vazia para montagem livre.
  - **Opção B (`Adicionar treino`):** cria sessão `IN_PROGRESS` a partir de um modelo `ACTIVE`, gerando snapshot independente dos exercícios e séries do modelo.
- **`RN-M04-02` (Precedência de pré-preenchimento):** ao iniciar via `Adicionar treino`:
  1. Se houver `Referência Mais Recente` para aquele modelo e exercício/série, pré-preenche `load` e `reps` sugeridos com os **últimos valores executados**;
  2. Se não houver referência (primeira utilização do modelo ou série recém-adicionada ao modelo), pré-preenche com os valores **planejados** do modelo.
  3. Em ambos os casos, os valores chegam como **sugestão editável** e a série inicia com `isCompleted = false` (não executada).
- **`RN-M04-03` (Sessão única em andamento):** permite apenas 1 sessão `IN_PROGRESS` ativa por vez para evitar confusão de auto-save. Ao tentar iniciar outra, o app pergunta explicitamente se o usuário deseja **Retomar**, **Concluir** ou **Descartar**.
- **`RN-M04-04` (Data civil local):** toda sessão recebe `sessionDate` em `YYYY-MM-DD` no fuso local do dispositivo, além de `startedAt` em ISO-8601 UTC.

### Módulo 5 — Execução (`RN-M05`)

- **`RN-M05-01` (Liberdade de edição na sessão):** durante a execução, o usuário pode alterar carga, repetições, adicionar/remover/reordenar séries e adicionar/remover exercícios sem modificar o modelo de origem.
- **`RN-M05-02` (Validação por série):** repetições devem ser inteiras `>= 1` e cargas decimais `>= 0` (mesma regra de `RN-M02-03` e `RN-M02-04`). Uma série só pode ser marcada como concluída (`isCompleted = true`) se ambos os valores forem válidos.
- **`RN-M05-03` (Observações):** observações são opcionais (até 500 caracteres por sessão/exercício e 250 por série), gravadas junto ao snapshot no Check-in.
- **`RN-M05-04` (Auto-save local):** cada edição confirmada é persistida localmente na sessão `IN_PROGRESS` sem impactar Histórico, Calendário de realizados, Gráficos ou `Referência Mais Recente`.
- **`RN-M05-05` (Descarte explícito):** descartar uma sessão `IN_PROGRESS` exige confirmação e apaga apenas o rascunho em andamento; nunca afeta modelos, histórico nem referências anteriores.

### Módulo 6 — Check-in (`RN-M06`)

- **`RN-M06-01` (Condição mínima para concluir):** o Check-in exige ao menos **1 exercício** e ao menos **1 série marcada como concluída (`isCompleted = true`)** com carga e repetições válidas.
- **`RN-M06-02` (Tratamento de séries pendentes):** se existirem séries com `isCompleted = false` no momento do Check-in, o app exibe alerta com 3 escolhas explícitas: `Voltar e revisar`, `Marcar pendentes como concluídas` ou `Concluir apenas as séries marcadas`. Séries descartadas na opção 3 não entram nos dados executados nem no cálculo de volume/PR.
- **`RN-M06-03` (Dados obrigatórios registrados no Check-in):** data (`YYYY-MM-DD`), horário (`startedAt` e `completedAt`), snapshot dos exercícios (nome, grupo muscular, equipamento, modalidade, unidade e ordem), séries executadas (posição, reps, carga, unidade, observação), observações da sessão e modelo de origem (`sourceTemplateId` + `sourceTemplateTitleSnapshot`, ou `null` se sessão do zero).
- **`RN-M06-04` (Atualização da Referência Mais Recente):** se a sessão possuir `sourceTemplateId` e sua data/horário (`sessionDate` + `completedAt`) for igual ou posterior à última referência registrada para aquele modelo:
  - Atualiza a `Referência Mais Recente` de cada série/exercício **efetivamente executado** na sessão;
  - Se um exercício do modelo não teve nenhuma série concluída nessa sessão específica, sua referência anterior é **preservada** (não é apagada);
  - Se a sessão tiver menos séries que o modelo, apenas as posições executadas atualizam suas referências; se tiver mais séries executadas, armazena também as posições extras vinculadas à referência da sessão.
  - Se for um **check-in retroativo** anterior ao check-in mais recente daquele modelo, ele **entra no Histórico e no Calendário normalmente**, mas **não regride** a `Referência Mais Recente`.
- **`RN-M06-05` (Atomicidade total):** a gravação de `COMPLETED` + snapshots + vínculo opcional com agendamento do calendário + atualização da `Referência Mais Recente` ocorre em uma única transação SQLite. Qualquer falha executa rollback completo.
- **`RN-M06-06` (Idempotência contra duplo clique):** tentativas simultâneas ou repetidas de acionar Check-in na mesma sessão já `COMPLETED` não criam registros duplicados no histórico.

### Módulo 7 — Calendário (`RN-M07`)

- **`RN-M07-01` (Fuso horário civil):** todo agrupamento diário, semanal e mensal usa `YYYY-MM-DD` local do dispositivo (evitando mudança de dia por UTC).
- **`RN-M07-02` (Semana configurável):** visão semanal exibe 7 dias contínuos (padrão: segunda a domingo).
- **`RN-M07-03` (Planejado ≠ Realizado no Calendário):** agendamentos futuros ou não executados nunca são contados como treinos realizados nem somam na frequência concluída.
- **`RN-M07-04` (Múltiplos treinos no mesmo dia):** o usuário pode concluir mais de uma sessão na mesma data; o calendário exibe indicador de quantidade e lista todas elas no detalhe do dia.
- **`RN-M07-05` (Dia de descanso vs. treino realizado):** se um dia estiver marcado como `Descanso` e o usuário concluir um treino nessa data, o app **mantém o registro do treino realizado** e sinaliza ambos os estados (oferecendo opção de remover a marcação de descanso).
- **`RN-M07-06` (Agendamento recorrente seguro):** editar ou remover uma recorrência semanal altera apenas ocorrências futuras não executadas; nunca apaga check-ins passados.
- **`RN-M07-07` (Acesso ao histórico por data):** tocar em qualquer data exibe todas as sessões concluídas daquela data em modo somente leitura, além dos treinos programados.

### Módulo 8 — Análise (`RN-M08`)

- **`RN-M08-01` (Fonte exclusiva de dados):** análises e gráficos consomem unicamente séries efetivamente executadas de sessões `COMPLETED`. Rascunhos, modelos planejados e séries não concluídas são excluídos.
- **`RN-M08-02` (Fórmulas determinísticas locais):**
  - **Volume da série:** `carga × repetições` (quando `carga > 0`).
  - **Volume da sessão (exercício):** soma do volume de todas as séries executadas daquele exercício na sessão.
  - **Volume em repetições (peso corporal):** soma de `repetições` de todas as séries executadas (usado em destaque quando `modalidade = BODYWEIGHT` ou todas as cargas forem `0`).
  - **Delta absoluto:** `valor_atual - valor_anterior`.
  - **Delta percentual:** `((valor_atual - valor_anterior) / valor_anterior) × 100` (exibido como `"N/D"` quando `valor_anterior = 0`, evitando divisão por zero).
  - **1RM estimado (Epley):** `carga × (1 + reps / 30)` — calculado **apenas** quando `carga > 0` e `1 <= reps <= 12`. Para `reps = 1`, o 1RM estimado é igual à própria `carga`. Para `reps > 12`, exibir `"Não aplicável (>12 reps)"`.
- **`RN-M08-03` (Separação de unidades):** séries executadas em `kg` e em `lb` nunca são somadas diretamente sem conversão explícita. Se um exercício tiver histórico misto, exibir filtro ou alerta de unidade (fator padrão caso o usuário altere exibição: `1 lb = 0.45359237 kg`).
- **`RN-M08-04` (Mínimo para comparação e tendência):**
  - `0 sessões`: estado vazio informativo (nenhum gráfico artificial).
  - `1 sessão`: exibe os valores executados da sessão única e informa `"Registre mais uma sessão para comparar evolução e tendência"`.
  - `>= 2 sessões`: habilita comparação direta entre sessões e classificação determinística de tendência entre as últimas sessões (`Em alta` se variação `> +1%`, `Estável` entre `-1%` e `+1%`, `Em queda` se `< -1%`).
- **`RN-M08-05` (Recordes Pessoais - PRs):** PR de carga máxima, PR de volume na sessão e melhor marca de repetições na maior carga são recalculados de forma determinística a partir do histórico imutável.

### Módulo 9 — Backup (`RN-M09`)

- **`RN-M09-01` (JSON como formato oficial de restauração):** somente o arquivo JSON versionado é lossless e elegível para importação/restauração completa.
- **`RN-M09-02` (CSV somente exportação analítica):** CSV usa UTF-8 (com BOM opcional para compatibilidade com planilhas), separador `,`, escape conforme RFC 4180 e neutralização de CSV Injection (prefixando células de texto que iniciem por `=`, `+`, `-`, `@`, `\t` ou `\r` com `'`).
- **`RN-M09-03` (Envelope de validação JSON):** exige `app: "AcadMarjor"`, `backupVersion`, `schemaVersion`, `exportedAt`, `counts` coerentes com os arrays e `integrityHash` (SHA-256 ou checksum determinístico do payload). Versões futuras incompatíveis são rejeitadas antes da escrita.
- **`RN-M09-04` (Deduplicação determinística):**
  - **Modo padrão (`Mesclar sem duplicar`):** compara por UUID primário; para sessões `COMPLETED`, também verifica assinatura canônica (`sessionDate + completedAt + sourceTemplateId + resumo de séries`) impedindo duplicar o mesmo check-in mesmo que tenha sido reexportado.
  - Registros existentes nunca são sobrescritos silenciosamente no modo mesclar.
  - **Modo alternativo (`Substituir dados atuais`):** substitui a base inteira dentro de transação única somente após dupla confirmação explícita do usuário (recomendando exportar backup atual antes).
- **`RN-M09-05` (Validação prévia e atomicidade):** 100% da validação (schema, tipos, faixas, datas, foreign keys internas e checksum) ocorre **em memória antes** de abrir a transação de escrita. Qualquer erro aborta com rollback total e zero modificação no banco local.
- **`RN-M09-06` (Recomputação segura pós-importação):** após mesclagem/importação, a `Referência Mais Recente` de cada modelo é garantida como a sessão `COMPLETED` cronologicamente mais recente daquele modelo.

---

## 3. Casos Extremos e Catálogo de Erros Padronizados

| Código        | Cenário / Caso Extremo                                                                       | Comportamento do Sistema                                                                        | Mensagem / Ação ao Usuário                                                           |
| :------------ | :------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------- |
| `ERR-VAL-001` | Título de modelo vazio ou `< 2` chars ao salvar `ACTIVE`.                                    | Bloqueia salvamento `ACTIVE`; mantém dados do formulário.                                       | "Informe um título para o treino (mín. 2 caracteres) ou salve como rascunho."        |
| `ERR-VAL-002` | Nome de exercício vazio ou `< 2` chars.                                                      | Bloqueia gravação e foca campo nome.                                                            | "Informe um nome válido para o exercício."                                           |
| `ERR-VAL-003` | Repetições `<= 0`, decimal (`10.5`) ou não numéricas.                                        | Rejeita entrada na série; mantém último valor válido ou limpa com alerta.                       | "As repetições devem ser um número inteiro positivo (ex.: 10)."                      |
| `ERR-VAL-004` | Carga negativa (`-5`) ou inválida (`abc`).                                                   | Rejeita entrada na série sem alterar outras séries.                                             | "A carga deve ser um número igual ou maior que zero."                                |
| `ERR-VAL-005` | Modelo `ACTIVE` sem exercícios ou com exercício sem séries.                                  | Bloqueia publicação; destaca exercício pendente na lista.                                       | "Adicione ao menos 1 exercício com 1 série válida antes de salvar o treino."         |
| `ERR-VAL-006` | Texto excede limite máximo (título, nome, observação).                                       | Impede truncamento silencioso e exibe contador de caracteres.                                   | "Limite de caracteres atingido."                                                     |
| `ERR-DOM-001` | Cadastro de exercício com nome já existente em exercício `ACTIVE` (ignorando acentos/caixa). | Bloqueia duplicidade; oferece abrir o exercício existente ou usar outro nome.                   | "Já existe um exercício ativo com esse nome."                                        |
| `ERR-DOM-002` | Tentativa de desarquivar exercício cujo nome colide com ativo.                               | Bloqueia reativação até renomear um dos dois.                                                   | "Renomeie o exercício antes de reativá-lo para evitar duplicidade."                  |
| `ERR-DOM-003` | Tentativa de iniciar novo treino com sessão `IN_PROGRESS` existente.                         | Não apaga sessão atual; exibe diálogo com opções explícitas.                                    | "Você já tem um treino em andamento. Deseja retomar, concluir ou descartar?"         |
| `ERR-DOM-004` | Tentativa de Check-in sem nenhuma série marcada como concluída.                              | Bloqueia conclusão e mantém sessão `IN_PROGRESS`.                                               | "Marque ao menos 1 série válida como concluída para fazer o check-in."               |
| `ERR-DOM-005` | Tentativa de Check-in com séries ainda não marcadas (`isCompleted = false`).                 | Exibe modal de confirmação com 3 opções (`Voltar`, `Marcar todas`, `Concluir apenas marcadas`). | "Existem X séries não concluídas. Como deseja finalizar?"                            |
| `ERR-DOM-006` | Check-in retroativo (data anterior ao último check-in do mesmo modelo).                      | Salva normalmente no Histórico e Calendário; **não** regride a Referência Mais Recente.         | "Check-in salvo no histórico. A referência atual do modelo foi mantida."             |
| `ERR-DOM-007` | Duplo toque rápido em "Concluir / Check-in".                                                 | Desabilita botão durante transação e aplica guarda de idempotência.                             | Conclui exatamente uma vez sem duplicar sessão.                                      |
| `ERR-DOM-008` | Check-in em data marcada como "Dia de Descanso".                                             | Registra o treino realizado normalmente e sinaliza sobreposição no calendário.                  | "Treino registrado neste dia (marcado anteriormente como descanso)."                 |
| `ERR-DOM-009` | Análise de exercício com 0 ou 1 sessão concluída, ou com `reps > 12` / `carga = 0`.          | Não gera gráficos falsos nem divisão por zero; exibe estados explicativos.                      | "Dados insuficientes para comparação" / "1RM não aplicável (>12 reps)".              |
| `ERR-DOM-010` | Exercício possui sessões misturando `kg` e `lb`.                                             | Não soma unidades incompatíveis; solicita seleção de unidade ou conversão explícita.            | "Este exercício possui registros em kg e lb. Selecione como visualizar."             |
| `ERR-INT-001` | Falha de gravação SQLite durante Check-in ou salvamento de modelo.                           | Rollback integral da transação; sessão permanece em `IN_PROGRESS` (ou rascunho preservado).     | "Não foi possível salvar agora. Seus dados continuam seguros; tente novamente."      |
| `ERR-INT-002` | Tentativa de editar sessão `COMPLETED` diretamente.                                          | Operação bloqueada pelo domínio/serviço (imutabilidade).                                        | "Sessões concluídas fazem parte do histórico imutável e não podem ser sobrescritas." |
| `ERR-INT-003` | App fechado abruptamente durante edição de modelo ou sessão.                                 | Rascunho (`DRAFT`) ou sessão `IN_PROGRESS` com auto-save é recuperado na reabertura.            | "Deseja retomar seu treino em andamento?"                                            |
| `ERR-BKP-001` | Arquivo importado não é JSON válido ou está truncado/corrompido.                             | Abortado antes de abrir escrita no banco.                                                       | "Arquivo de backup inválido ou corrompido. Nenhum dado local foi alterado."          |
| `ERR-BKP-002` | `app` diferente de `"AcadMarjor"` ou `schemaVersion` incompatível.                           | Abortado com diagnóstico de versão.                                                             | "Este backup não é compatível com esta versão do AcadMarjor."                        |
| `ERR-BKP-003` | Divergência de `integrityHash` ou `counts`.                                                  | Abortado antes de gravar; alerta adulteração/corrupção.                                         | "A verificação de integridade do backup falhou."                                     |
| `ERR-BKP-004` | Referência quebrada (ex.: série aponta para exercício inexistente no JSON).                  | Abortado antes de gravar; lista chaves inválidas.                                               | "O backup contém referências inconsistentes e foi rejeitado."                        |
| `ERR-BKP-005` | Erro de armazenamento/permissão ou falta de espaço na exportação/importação.                 | Capturado com rollback se em importação; exibe instrução clara.                                 | "Sem espaço ou permissão para acessar o arquivo local."                              |
| `ERR-BKP-006` | Reimportação do mesmo backup JSON já importado.                                              | Identifica duplicidades por UUID/assinatura e ignora registros já existentes (0 duplicações).   | "Nenhum novo registro encontrado: X registros já existiam."                          |
