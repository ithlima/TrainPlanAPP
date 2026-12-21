# ACCEPTANCE_CRITERIA — Catálogo Mestre de Critérios de Aceitação

> **Projeto:** AcadMarjor
> **Missão:** Missão 002 (Especificação Funcional Completa — Módulos 1 a 9)
> **Status:** Aprovado para especificação (nenhum código implementado)
> **Formato obrigatório:** `Dado (Given)` / `Quando (When)` / `Então (Then)`

---

## Módulo 1 — Exercícios (`CA-M01`)

- **`CA-M01-01` (Cadastro completo personalizado):** **Dado** que o catálogo está vazio, **Quando** o usuário cadastra `"Búlgaro"` com grupo `"Quadríceps"`, equipamento `"Halteres"`, modalidade `"Carga Unilateral/Por Lado"` e unidade `"kg"`, **Então** o exercício é salvo offline com UUID único e status `ACTIVE`, ficando disponível imediatamente em modelos e sessões.
- **`CA-M01-02` (Grupo/equipamento livre):** **Dado** o formulário de novo exercício, **Quando** o usuário digita um grupo muscular ou equipamento fora da lista sugerida (ex.: `"Antebraço"` / `"Corda adaptada"`), **Então** o sistema aceita e persiste o valor customizado normalmente.
- **`CA-M01-03` (Edição isolada do histórico):** **Dado** um exercício `"Elevação pélvica"` presente em uma sessão `COMPLETED`, **Quando** o usuário edita seu nome ou equipamento no catálogo, **Então** o catálogo é atualizado, mas o snapshot da sessão concluída preserva os dados gravados no dia do check-in.
- **`CA-M01-04` (Arquivamento seguro):** **Dado** um exercício vinculado a histórico existente, **Quando** o usuário toca em `"Arquivar"`, **Então** o status muda para `ARCHIVED`, ele some dos seletores padrão de novo treino e nenhuma sessão antiga é perdida ou quebrada.
- **`CA-M01-05` (Pesquisa e filtros):** **Dado** exercícios ativos e arquivados em diferentes grupos, **Quando** o usuário pesquisa `"elevacao"` (sem acento e minúsculo) e filtra por `"Glúteos"`, **Então** o sistema retorna `"Elevação pélvica"` em ordem alfabética.
- **`CA-M01-06` (Cadastro inline sem perda):** **Dado** que o usuário está montando um modelo com 1 exercício já configurado, **Quando** cadastra um novo exercício inline pelo seletor, **Então** o novo exercício é salvo e já retorna selecionado no modelo sem perder o que foi preenchido.
- **`CA-M01-07` (Erro de nome vazio ou duplicado):** **Dado** um exercício ativo `"Supino reto"`, **Quando** o usuário tenta cadastrar `""` ou `"supino reto"`, **Então** o sistema bloqueia com `ERR-VAL-002` ou `ERR-DOM-001` sem criar registro inválido.
- **`CA-M01-08` (Conflito ao desarquivar):** **Dado** um exercício arquivado `"Remada"` e outro ativo `"Remada"`, **Quando** o usuário tenta desarquivar o primeiro, **Então** o sistema bloqueia com `ERR-DOM-002` orientando renomeá-lo antes.

## Módulo 2 — Criação de Modelos (`CA-M02`)

- **`CA-M02-01` (Fluxo completo de 12 passos — exemplo canônico):** **Dado** que o usuário seleciona `"Criar treino"`, **Quando** informa `"Treino 1 — Quadríceps"`, adiciona `1. Búlgaro` (`12/10 kg`, `12/10 kg`, `10/10 kg`), `2. Elevação pélvica` (`12/40 kg`, `10/40 kg`, `10/40 kg`) e `3. Cadeira extensora` (`15/25 kg`, `12/25 kg`, `12/25 kg`) e toca em `"Salvar treino"`, **Então** a ficha inteira é salva em transação única como `ACTIVE`, preservando exatamente a ordem, quantidades, repetições, cargas e unidade `kg`.
- **`CA-M02-02` (Individualidade e quantidades distintas):** **Dado** um modelo com 2 exercícios, **Quando** o usuário configura 4 séries heterogêneas no Exercício 1 e 2 séries no Exercício 2 e altera apenas a carga da Série 3 do Exercício 1 para `12.5 kg`, **Então** nenhuma outra série é alterada e ambas as quantidades distintas são preservadas.
- **`CA-M02-03` (Adicionar, remover e reordenar):** **Dado** um exercício com 3 séries (`1: 10kg`, `2: 12kg`, `3: 14kg`), **Quando** o usuário remove a série 2 e move a antiga série 3 para cima, **Então** as séries ficam renumeradas continuamente como `1: 14kg` e `2: 10kg`; o mesmo vale ao reordenar exercícios (`1..N`).
- **`CA-M02-04` (Salvar e retomar rascunho):** **Dado** um formulário incompleto (título vazio ou exercício sem séries), **Quando** o usuário toca em `"Salvar rascunho"` e fecha o app, **Então** o modelo é persistido como `DRAFT` sem perda de dados e pode ser retomado posteriormente.
- **`CA-M02-05` (Validação de título obrigatório):** **Dado** um modelo preenchido com exercícios mas com `"Título do treino"` vazio, **Quando** o usuário toca em `"Salvar treino"`, **Então** o sistema bloqueia com `ERR-VAL-001` e mantém todo o restante do formulário.
- **`CA-M02-06` (Validação de mínimo estrutural):** **Dado** um modelo com título válido mas sem exercícios ou com um exercício contendo 0 séries, **Quando** o usuário toca em `"Salvar treino"`, **Então** o sistema bloqueia com `ERR-VAL-005` e aponta exatamente o item pendente.
- **`CA-M02-07` (Validação de repetições):** **Dado** uma série dentro do formulário, **Quando** o usuário informa `0`, `-3` ou `10.5` em repetições, **Então** o sistema rejeita com `ERR-VAL-003` exigindo inteiro positivo (`>= 1`).
- **`CA-M02-08` (Validação de cargas decimais e zero):** **Dado** uma série no formulário, **Quando** o usuário informa `0`, `12,5` ou `12.50`, **Então** o sistema aceita e normaliza (`0` / `12.5`); quando informa `-5`, rejeita com `ERR-VAL-004`.

## Módulo 3 — Modelos Salvos (`CA-M03`)

- **`CA-M03-01` (Biblioteca e pesquisa):** **Dado** que existem `"Treino 1 — Quadríceps"`, `"Treino 2 — Costas"` e `"Treino 3 — Peito e Tríceps"`, **Quando** o usuário abre `Modelos Salvos` e pesquisa `"Peito"` ou `"Búlgaro"`, **Então** apenas os modelos correspondentes são retornados, separados entre `Ativos`, `Rascunhos` e `Arquivados`.
- **`CA-M03-02` (Visualização de últimos resultados):** **Dado** um modelo com check-in anterior, **Quando** o usuário abre seu detalhe, **Então** vê separadamente os valores **planejados** e os **últimos resultados executados** com a data do check-in; sem check-ins, vê `"Sem execuções registradas"`.
- **`CA-M03-03` (Edição sem afetar histórico):** **Dado** `"Treino 1 — Quadríceps"` já utilizado em 3 check-ins, **Quando** o usuário edita o modelo removendo 1 exercício e mudando cargas, **Então** os 3 check-ins antigos permanecem idênticos ao momento em que foram concluídos.
- **`CA-M03-04` (Duplicação limpa):** **Dado** um modelo ativo com histórico, **Quando** o usuário toca em `"Duplicar"`, **Então** é criado um novo modelo `ACTIVE` independente com sufixo `(cópia)`, novos UUIDs e sem herdar histórico nem `Referência Mais Recente`.
- **`CA-M03-05` (Arquivamento e reativação):** **Dado** um modelo ativo com histórico e recorrência futura, **Quando** o usuário o arquiva, **Então** ele some do seletor de novo treino, encerra ocorrências futuras no calendário, mas preserva histórico passado e pode ser reativado.
- **`CA-M03-06` (Reutilização direta e descarte de rascunho):** **Dado** um modelo `ACTIVE` e um `DRAFT`, **Quando** o usuário toca em `"Iniciar treino"` no `ACTIVE`, inicia o fluxo `Adicionar treino`; quando descarta o `DRAFT` após confirmação, nenhum modelo ativo ou histórico é afetado.

## Módulo 4 — Registro de Treinos (`CA-M04`)

- **`CA-M04-01` (Opção A — `Adicionar novo treino`):** **Dado** que não há sessão `IN_PROGRESS`, **Quando** o usuário escolhe `"Adicionar novo treino"`, **Então** uma sessão avulsa (`sourceTemplateId = null`) é aberta vazia para montagem livre sem depender de modelo.
- **`CA-M04-02` (Opção B — primeiro uso do modelo):** **Dado** um modelo `ACTIVE` sem check-ins anteriores, **Quando** o usuário escolhe `"Adicionar treino"` e seleciona esse modelo, **Então** a sessão inicia com snapshot dos exercícios e séries pré-preenchidos com os valores **planejados** e `isCompleted = false`.
- **`CA-M04-03` (Opção B — uso recorrente pela Referência Mais Recente):** **Dado** que o último check-in de `"Treino 1 — Quadríceps"` teve `Búlgaro` Série 1 executada com `14 kg / 12 reps` (enquanto o planejado era `10 kg / 12 reps`), **Quando** o usuário inicia nova sessão via `"Adicionar treino"`, **Então** a Série 1 vem pré-preenchida com `14 kg / 12 reps` e identificada como último resultado, sem entrar no histórico antes do novo check-in.
- **`CA-M04-04` (Proteção contra sessão já em andamento):** **Dado** uma sessão `IN_PROGRESS` existente, **Quando** o usuário tenta iniciar outro treino (Opção A ou B), **Então** o sistema exibe `ERR-DOM-003` com opções `Retomar`, `Concluir` ou `Descartar e iniciar nova`.
- **`CA-M04-05` (Data retroativa):** **Dado** que o usuário deseja lançar um treino esquecido de ontem, **Quando** altera `sessionDate` ao iniciar ou registrar a sessão, **Então** a sessão utiliza a data civil local escolhida (`YYYY-MM-DD`).

## Módulo 5 — Execução (`CA-M05`)

- **`CA-M05-01` (Edição de carga e repetições na execução):** **Dado** uma sessão `IN_PROGRESS` criada a partir de modelo, **Quando** o usuário muda carga e repetições de uma série específica, **Então** somente essa série na sessão é alterada e o modelo base permanece inalterado.
- **`CA-M05-02` (Alteração da quantidade de séries/exercícios):** **Dado** uma sessão `IN_PROGRESS`, **Quando** o usuário adiciona uma série extra e remove um exercício apenas nessa sessão, **Então** a renumeração ocorre apenas na sessão e o modelo de origem continua intacto.
- **`CA-M05-03` (Marcação de conclusão e observações):** **Dado** séries preenchidas na sessão, **Quando** o usuário marca séries como concluídas e adiciona observações (sessão, exercício ou série), **Então** o contador de progresso atualiza em tempo real e apenas séries marcadas contam como executadas.
- **`CA-M05-04` (Auto-save e recuperação):** **Dado** alterações feitas na sessão `IN_PROGRESS`, **Quando** o app é encerrado e reaberto, **Então** a sessão é recuperada exatamente com todas as edições e marcações feitas (`ERR-INT-003`), sem aparecer em Histórico/Gráficos antes do Check-in.
- **`CA-M05-05` (Validação durante execução):** **Dado** uma série em edição, **Quando** o usuário digita carga `-2` ou repetições `0`, **Então** o sistema bloqueia a marcação de conclusão da série exibindo `ERR-VAL-004` ou `ERR-VAL-003`.
- **`CA-M05-06` (Descarte seguro):** **Dado** uma sessão `IN_PROGRESS`, **Quando** o usuário confirma `"Descartar sessão"`, **Então** apenas o rascunho em andamento é apagado; modelos, referências anteriores e histórico permanecem intactos.

## Módulo 6 — Check-in (`CA-M06`)

- **`CA-M06-01` (Registro completo do Check-in):** **Dado** uma sessão vinculada a modelo com séries marcadas como concluídas, **Quando** o usuário confirma o Check-in, **Então** o registro `COMPLETED` grava de forma imutável data (`YYYY-MM-DD`), horário (`startedAt`/`completedAt`), exercícios (snapshot), séries executadas, cargas, repetições, unidade, observações e modelo de origem.
- **`CA-M06-02` (Check-in de treino avulso):** **Dado** uma sessão iniciada do zero (`sourceTemplateId = null`), **Quando** o usuário conclui o Check-in, **Então** ela é gravada no Histórico e no Calendário normalmente sem tentar atualizar nenhum modelo.
- **`CA-M06-03` (Check-in vazio bloqueado):** **Dado** uma sessão com zero séries marcadas como concluídas, **Quando** o usuário toca em `"Check-in"`, **Então** o sistema bloqueia com `ERR-DOM-004` mantendo a sessão `IN_PROGRESS`.
- **`CA-M06-04` (Séries pendentes no Check-in):** **Dado** uma sessão com 6 séries marcadas e 3 não marcadas, **Quando** o usuário toca em `"Check-in"`, **Então** o sistema exibe `ERR-DOM-005` com escolha explícita entre `Voltar e revisar`, `Marcar pendentes como concluídas` ou `Concluir apenas as séries marcadas`.
- **`CA-M06-05` (Atualização atômica da Referência Mais Recente):** **Dado** que o Check-in é concluído hoje em uma sessão vinculada a um modelo, **Quando** a transação SQLite confirma, **Então** a `Referência Mais Recente` do modelo passa a refletir as séries executadas dessa sessão; se houver erro simulado no banco, ocorre rollback completo (`ERR-INT-001`) e nada muda.
- **`CA-M06-06` (Check-in retroativo não regride referência):** **Dado** que o modelo já possui check-in em `2026-12-20`, **Quando** o usuário conclui um check-in retroativo para `2026-12-15`, **Então** o treino de `2026-12-15` entra no Histórico e no Calendário, mas a `Referência Mais Recente` permanece com os dados de `2026-12-20` (`ERR-DOM-006`).
- **`CA-M06-07` (Idempotência e imutabilidade):** **Dado** um check-in em processamento ou já concluído, **Quando** ocorre duplo toque rápido (`ERR-DOM-007`) ou tentativa de edição posterior (`ERR-INT-002`), **Então** nenhum duplicado é criado e o histórico concluído permanece somente leitura.

## Módulo 7 — Calendário (`CA-M07`)

- **`CA-M07-01` (Visão mensal e semanal):** **Dado** o usuário na tela de `Calendário`, **Quando** alterna entre `Mensal` e `Semanal` e navega entre períodos, **Então** os dias são exibidos no fuso civil local (`YYYY-MM-DD`) com indicadores visuais distintos para programado, realizado e descanso.
- **`CA-M07-02` (Treinos programados ≠ realizados):** **Dado** um modelo programado para toda segunda-feira, **Quando** a segunda ainda não teve check-in, **Então** o dia exibe apenas indicador de `Programado` e **não** entra na contagem de treinos realizados.
- **`CA-M07-03` (Marcar e desmarcar dia de descanso):** **Dado** um dia sem treino realizado, **Quando** o usuário marca `"Dia de descanso"`, **Então** o dia exibe indicador de descanso e soma no resumo de descanso do período.
- **`CA-M07-04` (Múltiplos treinos no mesmo dia):** **Dado** que o usuário concluiu 2 sessões no mesmo dia, **Quando** toca nessa data no calendário, **Então** ambas as sessões concluídas aparecem listadas com seus horários e detalhes acessíveis.
- **`CA-M07-05` (Treino realizado em dia de descanso):** **Dado** um dia marcado como descanso, **Quando** o usuário conclui um check-in nessa data, **Então** o treino realizado é preservado e o dia exibe ambos os estados (`ERR-DOM-008`).
- **`CA-M07-06` (Histórico acessível por data):** **Dado** uma data com check-in concluído há meses, **Quando** o usuário toca na data e seleciona a sessão, **Então** o histórico detalhado e imutável (exercícios, séries, cargas, repetições, horário e observações) abre em modo leitura.

## Módulo 8 — Análise (`CA-M08`)

- **`CA-M08-01` (Gráficos offline usando só dados executados):** **Dado** um exercício com sessões `COMPLETED` e uma sessão `IN_PROGRESS` com carga maior, **Quando** o usuário abre os gráficos de carga, repetições e volume, **Então** a renderização SVG (`react-native-svg`) ocorre offline e inclui exclusivamente as sessões `COMPLETED`.
- **`CA-M08-02` (Volume para carga externa e peso corporal):** **Dado** séries `10×40 kg` e `10×40 kg` em um exercício externo, **Quando** o volume é calculado, **Então** exibe `800 kg`; **Dado** um exercício `BODYWEIGHT` com `3×12` e carga `0`, **Então** destaca volume em repetições (`36 reps`) em vez de exibir gráfico zerado enganoso.
- **`CA-M08-03` (Comparação entre duas sessões):** **Dado** duas sessões selecionadas (ex.: `1200 kg` vs `1350 kg`), **Quando** o usuário visualiza a comparação, **Então** o sistema exibe delta absoluto `+150 kg` e percentual `+12,5%` (ou `"N/D"` se o valor base for `0`).
- **`CA-M08-04` (Estimativa de progressão e PRs):** **Dado** um exercício com `>= 2` sessões com `carga > 0` e `1 <= reps <= 12`, **Quando** a análise é calculada localmente, **Então** exibe PRs, tendência determinística (`Em alta` / `Estável` / `Em queda`) e 1RM estimado via Epley; se `reps > 12`, exibe `"1RM não aplicável (>12 reps)"`.
- **`CA-M08-05` (Unidades mistas):** **Dado** um exercício com registros em `kg` e em `lb`, **Quando** o usuário abre a análise, **Então** o sistema não soma valores incompatíveis diretamente e solicita filtro ou conversão explícita (`ERR-DOM-010`).
- **`CA-M08-06` (Poucos dados):** **Dado** um exercício com `0` ou `1` sessão concluída, **Quando** o usuário abre a análise, **Então** não ocorre erro nem gráfico artificial; exibe estado informativo (`ERR-DOM-009`).

## Módulo 9 — Backup (`CA-M09`)

- **`CA-M09-01` (Exportação JSON completa):** **Dado** um banco com exercícios, modelos, referências, check-ins, programações e descanso, **Quando** o usuário exporta JSON, **Então** gera arquivo versionado com `app: "AcadMarjor"`, `counts`, `integrityHash` e todos os registros lossless, exibindo resumo final.
- **`CA-M09-02` (Exportação CSV segura):** **Dado** histórico de séries incluindo texto iniciando com `=`, **Quando** o usuário exporta CSV, **Então** gera arquivo UTF-8 RFC 4180 com neutralização de CSV Injection e aviso explícito de que CSV é apenas para análise.
- **`CA-M09-03` (Rejeição de backup inválido):** **Dado** um arquivo JSON truncado (`ERR-BKP-001`), de versão incompatível (`ERR-BKP-002`), com hash divergente (`ERR-BKP-003`) ou com `exerciseId` inexistente (`ERR-BKP-004`), **Quando** o usuário tenta importá-lo, **Então** a validação prévia em memória rejeita o arquivo sem modificar nenhum dado local.
- **`CA-M09-04` (Mesclagem sem duplicação / idempotência):** **Dado** um backup válido já importado anteriormente, **Quando** o usuário o importa novamente no modo padrão `"Mesclar sem duplicar"`, **Então** o sistema identifica todas as duplicidades por UUID/assinatura e adiciona **0 registros duplicados** (`ERR-BKP-006`).
- **`CA-M09-05` (Atomicidade na importação):** **Dado** uma falha simulada de SQLite no meio da importação, **Quando** a gravação falha, **Então** ocorre rollback integral da transação e o banco local volta exatamente ao estado anterior (`ERR-INT-001`).
- **`CA-M09-06` (Restauração completa com dupla confirmação):** **Dado** o modo `"Substituir dados atuais"`, **Quando** o usuário confirma duas vezes com um backup JSON válido, **Então** o banco é substituído atomicamente e todos os relacionamentos/snapshots ficam íntegros.
- **`CA-M09-07` (Recomputação da Referência Mais Recente):** **Dado** a importação de sessões concluídas mais recentes de um modelo, **Quando** a importação finaliza, **Então** a `Referência Mais Recente` reflete o check-in cronologicamente mais recente daquele modelo.
