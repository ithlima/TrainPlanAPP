# USER_FLOWS — Fluxos de Usuário Completos

> **Projeto:** AcadMarjor
> **Missão:** Missão 002 (Especificação Funcional Completa — Módulos 1 a 9)
> **Status:** Aprovado para especificação (nenhum código implementado)
> **Regra de Qualidade:** Todos os fluxos abaixo incluem passo a passo, casos extremos, comportamentos de erro e critérios **Given / When / Then (`Dado` / `Quando` / `Então`)**.

---

## `FL-01` — Cadastro, Pesquisa, Edição e Arquivamento de Exercício (`MOD-01`)

- **Pré-condições:** App aberto offline em qualquer estado do catálogo (vazio ou populado).
- **Passo a passo:**
  1. Usuário acessa `Exercícios`.
  2. Toca em **"Novo exercício"**.
  3. Informa `Nome` (ex.: `Búlgaro`), seleciona ou digita `Grupo muscular` (ex.: `Quadríceps`), seleciona ou digita `Equipamento` (ex.: `Halteres`), seleciona `Modalidade de carga` (ex.: `Carga Unilateral/Por Lado`) e `Unidade padrão` (`kg`).
  4. Toca em **"Salvar exercício"**.
  5. Para localizar depois, usa campo de pesquisa ou filtro por grupo muscular/equipamento/status.
  6. Para ajustar metadados, abre o exercício e toca em **"Editar"**, salvando as mudanças.
  7. Para retirar de uso sem perder histórico, toca em **"Arquivar"** e confirma.
- **Casos extremos e erros:**
  - Nome vazio (`ERR-VAL-002`): bloqueia gravação e mantém campos preenchidos.
  - Nome equivalente a outro exercício `ACTIVE` ignorando caixa/acentos (`ERR-DOM-001`): bloqueia duplicidade e oferece abrir o existente.
  - Desarquivar exercício cujo nome colide com ativo (`ERR-DOM-002`): exige renomear antes.
  - Exercício arquivado vinculado a sessões antigas: histórico preserva snapshot intacto.
- **Critérios Given / When / Then:**
  - **Dado (Given)** que não existe exercício ativo com o nome `"Búlgaro"`, **Quando (When)** o usuário preenche nome, grupo `"Quadríceps"`, equipamento `"Halteres"`, modalidade `"Carga Unilateral/Por Lado"`, unidade `"kg"` e toca em `"Salvar exercício"`, **Então (Then)** o exercício é persistido com status `ACTIVE` e aparece imediatamente na pesquisa e nos seletores de treino.
  - **Dado (Given)** que já existe exercício ativo `"Búlgaro"`, **Quando (When)** o usuário tenta cadastrar `"bulgaro"` ou `"BÚLGARO"`, **Então (Then)** o sistema exibe `ERR-DOM-001` e impede a duplicidade.
  - **Dado (Given)** que o exercício `"Búlgaro"` já possui sessões `COMPLETED`, **Quando (When)** o usuário o arquiva, **Então (Then)** ele deixa de aparecer nos seletores padrão de novos treinos, mas todas as sessões antigas continuam exibindo `"Búlgaro"` e seus resultados intactos.

---

## `FL-02` — Criação Completa de Modelo de Treino por Formulário (`MOD-02`)

- **Pré-condições:** Usuário está na aba/tela de `Modelos de Treino` ou `Início`.
- **Passo a passo obrigatório (12 etapas):**
  1. O usuário seleciona **"Criar treino"**.
  2. Aparece o campo **"Título do treino"**.
  3. O usuário informa o nome, por exemplo: **`Treino 1 — Quadríceps`**.
  4. Abaixo aparece a opção **"Adicionar exercícios"**.
  5. O usuário seleciona exercícios cadastrados ou cadastra novos (via `FL-03`).
  6. Cada exercício aparece em uma **lista numerada e ordenável** (1, 2, 3...).
  7. O usuário toca em um exercício para configurar seus detalhes.
  8. Dentro do exercício, aparece a configuração das **séries**.
  9. Para cada série, o usuário informa: **número da série**, **quantidade de repetições** e **carga** (com unidade identificável `kg`/`lb`).
  10. O usuário pode adicionar, remover e reordenar séries (renumerando `1..M`).
  11. O usuário volta à lista e configura os demais exercícios.
  12. Depois de configurar tudo, seleciona **"Salvar treino"**.
- **Exemplo canônico validado neste fluxo:**
  - **`Treino 1 — Quadríceps`**
    - **Exercício 1 — Búlgaro:** Série 1: `12 reps / 10 kg` · Série 2: `12 reps / 10 kg` · Série 3: `10 reps / 10 kg`
    - **Exercício 2 — Elevação pélvica:** Série 1: `12 reps / 40 kg` · Série 2: `10 reps / 40 kg` · Série 3: `10 reps / 40 kg`
    - **Exercício 3 — Cadeira extensora:** Série 1: `15 reps / 25 kg` · Série 2: `12 reps / 25 kg` · Série 3: `12 reps / 25 kg`
- **Casos extremos e erros:**
  - Título vazio (`ERR-VAL-001`), nenhum exercício ou exercício sem séries (`ERR-VAL-005`): bloqueia salvar como `ACTIVE` e aponta pendências sem apagar campos.
  - Repetições `0`, negativas ou decimais (`ERR-VAL-003`): rejeita entrada com alerta claro.
  - Carga negativa (`ERR-VAL-004`): rejeita entrada mantendo outras séries intactas.
  - Falha SQLite ao salvar (`ERR-INT-001`): rollback transacional completo e formulário mantido na tela.
- **Critérios Given / When / Then:**
  - **Dado (Given)** que o usuário está no formulário `"Criar treino"`, **Quando (When)** preenche `"Treino 1 — Quadríceps"`, adiciona `Búlgaro`, `Elevação pélvica` e `Cadeira extensora` com todas as séries do exemplo canônico e toca em `"Salvar treino"`, **Então (Then)** o modelo é persistido atomicamente como ficha `ACTIVE` reutilizável preservando exatamente a ordem dos exercícios, a ordem das séries, as repetições, as cargas e a unidade `kg`.
  - **Dado (Given)** que o usuário configurou `Búlgaro` com 3 séries mas deixou `Elevação pélvica` com 0 séries, **Quando (When)** toca em `"Salvar treino"`, **Então (Then)** o sistema exibe `ERR-VAL-005`, destaca `Elevação pélvica` como pendente e não perde os dados de `Búlgaro`.
  - **Dado (Given)** que o usuário digita `10.5` em repetições ou `-10` em carga, **Quando (When)** tenta confirmar, **Então (Then)** o sistema rejeita com `ERR-VAL-003` ou `ERR-VAL-004` e mantém os demais valores inalterados.

---

## `FL-03` — Cadastro Inline de Novo Exercício Durante a Montagem (`MOD-01`, `MOD-02`, `MOD-04`)

- **Pré-condições:** Usuário está no seletor de exercícios aberto a partir de um modelo (`FL-02`) ou de uma sessão (`FL-06`/`FL-08`).
- **Passo a passo:**
  1. Usuário pesquisa o exercício desejado (ex.: `"Cadeira extensora"`).
  2. Caso não encontre, toca em **"Cadastrar novo exercício"**.
  3. O campo nome já vem pré-preenchido com o texto pesquisado.
  4. Usuário define grupo muscular, equipamento, modalidade de carga e unidade padrão.
  5. Toca em **"Salvar e adicionar"**.
  6. O modal fecha e o exercício já retorna selecionado na lista de origem, preservando título e séries previamente configurados.
- **Casos extremos e erros:**
  - Cancelar o cadastro inline: retorna ao formulário anterior sem perder nada.
  - Nome duplicado de exercício ativo (`ERR-DOM-001`): oferece selecionar o exercício já existente diretamente.
- **Critérios Given / When / Then:**
  - **Dado (Given)** que o usuário está montando `"Treino 1 — Quadríceps"` e já configurou `"Búlgaro"`, **Quando (When)** busca `"Cadeira extensora"`, cadastra inline e toca em `"Salvar e adicionar"`, **Então (Then)** `"Cadeira extensora"` é criado como `ACTIVE` e adicionado à posição 2 do modelo sem perder `"Búlgaro"`.
  - **Dado (Given)** que o usuário cancela o cadastro inline, **Quando (When)** volta ao formulário, **Então (Then)** nenhum exercício fantasma é criado e todos os dados anteriores do modelo permanecem intactos.

---

## `FL-04` — Salvamento e Retomada de Rascunho de Modelo (`MOD-02`)

- **Pré-condições:** Usuário iniciou `"Criar treino"` e preencheu dados parciais.
- **Passo a passo:**
  1. Usuário toca em **"Salvar rascunho"** (ou decide sair do formulário com alterações pendentes e escolhe `"Salvar como rascunho"`).
  2. Sistema salva o modelo com status `DRAFT` mesmo sem título final ou sem séries em todos os exercícios.
  3. Mais tarde, usuário acessa a aba `Rascunhos` dentro de `Modelos Salvos` e toca no rascunho para retomar.
  4. Completa os dados obrigatórios e toca em **"Salvar treino"**, promovendo o status de `DRAFT` para `ACTIVE`.
- **Casos extremos e erros:**
  - Fechar o app abruptamente: rascunho salvo é recuperado na seção `Rascunhos`.
  - Rascunho `DRAFT` nunca aparece no seletor `Adicionar treino` nem no agendamento do calendário.
- **Critérios Given / When / Then:**
  - **Dado (Given)** que o usuário digitou `"Treino 2 — Costas"` e adicionou `"Remada baixa"` sem configurar séries, **Quando (When)** escolhe `"Salvar rascunho"`, **Então (Then)** o modelo é salvo como `DRAFT` sem erro de completude e não aparece no seletor de iniciar treino.
  - **Dado (Given)** que o usuário retoma esse `DRAFT`, adiciona 3 séries válidas e toca em `"Salvar treino"`, **Então (Then)** o modelo passa a `ACTIVE` e fica disponível para reutilização.

---

## `FL-05` — Gestão da Biblioteca de Modelos Salvos (`MOD-03`)

- **Pré-condições:** Usuário possui modelos salvos (ex.: `Treino 1 — Quadríceps`, `Treino 2 — Costas`, `Treino 3 — Peito e Tríceps`).
- **Passo a passo:**
  1. Usuário abre `Modelos Salvos`.
  2. Consulta a lista segmentada em `Ativos`, `Rascunhos` e `Arquivados`.
  3. Pesquisa por título (ex.: `"Costas"`) ou por nome de exercício (ex.: `"Búlgaro"`).
  4. Abre um modelo para visualizar sua definição planejada **e** a seção separada **"Últimos resultados executados"** (`Referência Mais Recente` + data do check-in).
  5. Pode executar: **Editar**, **Duplicar**, **Arquivar/Desarquivar** ou **Iniciar treino (Reutilizar)**.
- **Casos extremos e erros:**
  - Modelo sem check-in prévio: exibe `"Sem execuções registradas"` na seção de últimos resultados.
  - Editar modelo com histórico: altera apenas planejamentos futuros; sessões antigas permanecem inalteradas.
  - Duplicar modelo: gera novo UUID com sufixo `(cópia)` sem herdar histórico nem referência.
- **Critérios Given / When / Then:**
  - **Dado (Given)** que existem os modelos `"Treino 1 — Quadríceps"`, `"Treino 2 — Costas"` e `"Treino 3 — Peito e Tríceps"`, **Quando (When)** o usuário pesquisa `"Búlgaro"`, **Então (Then)** apenas os modelos que contêm `"Búlgaro"` são exibidos.
  - **Dado (Given)** que `"Treino 1 — Quadríceps"` já possui 2 check-ins concluídos, **Quando (When)** o usuário o edita alterando a carga planejada do `Búlgaro` para `15 kg`, **Então (Then)** o modelo futuro reflete `15 kg` planejado, mas os 2 check-ins antigos continuam exibindo exatamente as cargas executadas na época.
  - **Dado (Given)** que o usuário duplica `"Treino 2 — Costas"`, **Quando (When)** abre a cópia `"Treino 2 — Costas (cópia)"`, **Então (Then)** ela contém os mesmos exercícios/séries planejadas, mas exibe `"Sem execuções registradas"`.

---

## `FL-06` — Registro de Treino — Opção A: `Adicionar novo treino` (`MOD-04`)

- **Pré-condições:** Usuário acessa a ação de registro de treino (a partir de `Início` ou `Calendário`).
- **Passo a passo:**
  1. Usuário seleciona **"Adicionar novo treino"** (montar do zero).
  2. Se não houver sessão `IN_PROGRESS`, o app cria uma nova sessão com `sourceTemplateId = null`, data civil local de hoje (editável) e lista vazia.
  3. Usuário informa um título opcional (ou mantém padrão `"Treino avulso — DD/MM/AAAA"`).
  4. Toca em **"Adicionar exercícios"** para incluir movimentos cadastrados ou criar inline (`FL-03`) e adicionar séries.
  5. Avança diretamente para o fluxo de execução (`FL-08`).
- **Casos extremos e erros:**
  - Já existe sessão `IN_PROGRESS` (`ERR-DOM-003`): exibe diálogo `Retomar`, `Concluir` ou `Descartar e iniciar nova`.
- **Critérios Given / When / Then:**
  - **Dado (Given)** que não existe sessão `IN_PROGRESS`, **Quando (When)** o usuário toca em `"Adicionar novo treino"`, **Então (Then)** uma sessão avulsa (`sourceTemplateId = null`) é criada vazia e aberta imediatamente para montagem e execução sem exigir modelo salvo.
  - **Dado (Given)** que já existe uma sessão `IN_PROGRESS`, **Quando (When)** o usuário toca em `"Adicionar novo treino"`, **Então (Then)** o sistema exibe `ERR-DOM-003` e impede sobrescrever silenciosamente a sessão atual.

---

## `FL-07` — Registro de Treino — Opção B: `Adicionar treino` a partir de Modelo (`MOD-04`)

- **Pré-condições:** Existe ao menos um modelo `ACTIVE` (ex.: `Treino 1 — Quadríceps`).
- **Passo a passo:**
  1. Usuário seleciona **"Adicionar treino"**.
  2. Visualiza lista de modelos `ACTIVE` (com opção de pesquisar).
  3. Seleciona um modelo (ex.: `Treino 1 — Quadríceps`).
  4. O app cria uma nova sessão `IN_PROGRESS` por **snapshot** vinculado a `sourceTemplateId`.
  5. Para cada série:
     - Se houver `Referência Mais Recente` daquele modelo, pré-preenche com os últimos valores **executados** e identifica `"Último: X kg × Y"`;
     - Caso contrário, pré-preenche com os valores **planejados** do modelo e identifica `"Planejado: X kg × Y"`.
  6. Todas as séries iniciam com `isCompleted = false` (ainda não executadas).
- **Casos extremos e erros:**
  - Nenhum modelo ativo disponível: exibe estado vazio orientando criar um modelo (`FL-02`) ou usar `"Adicionar novo treino"` (`FL-06`).
  - Sessão `IN_PROGRESS` já aberta: dispara `ERR-DOM-003`.
- **Critérios Given / When / Then:**
  - **Dado (Given)** que `"Treino 1 — Quadríceps"` nunca teve check-in e tem `Búlgaro` Série 1 planejada em `12 reps / 10 kg`, **Quando (When)** o usuário seleciona `"Adicionar treino"` e escolhe esse modelo, **Então (Then)** a sessão inicia com `12 reps / 10 kg` pré-preenchidos como sugestão e `isCompleted = false`.
  - **Dado (Given)** que o último check-in de `"Treino 1 — Quadríceps"` executou `Búlgaro` Série 1 em `12 reps / 14 kg`, **Quando (When)** o usuário inicia nova sessão via `"Adicionar treino"`, **Então (Then)** a Série 1 vem pré-preenchida com `14 kg / 12 reps` (Referência Mais Recente) sem alterar o valor planejado original do modelo nem criar histórico antes do check-in.

---

## `FL-08` — Execução de Sessão com Edição Livre e Auto-Save (`MOD-05`)

- **Pré-condições:** Existe uma sessão `IN_PROGRESS` iniciada por `FL-06` ou `FL-07`.
- **Passo a passo:**
  1. Usuário visualiza lista de exercícios e séries da sessão.
  2. Ajusta livremente carga e repetições de qualquer série individualmente (ex.: Série 2 de `10 kg` para `12.5 kg`).
  3. Adiciona nova série, remove série ou reordena séries/exercícios apenas nesta sessão.
  4. Marca cada série como **concluída** à medida que executa.
  5. Registra observações opcionais (na sessão, exercício ou série).
  6. Cada alteração é persistida automaticamente (`auto-save` local) no SQLite.
- **Casos extremos e erros:**
  - Carga negativa (`ERR-VAL-004`) ou repetições `0`/decimais (`ERR-VAL-003`): impede marcar série como concluída e mantém valor válido anterior.
  - App fechado abruptamente no meio da execução (`ERR-INT-003`): ao reabrir, usuário pode retomar exatamente do ponto em que parou.
  - Descartar sessão: pede confirmação dupla e nunca afeta modelo nem histórico.
- **Critérios Given / When / Then:**
  - **Dado (Given)** uma sessão `IN_PROGRESS` iniciada de `"Treino 1 — Quadríceps"`, **Quando (When)** o usuário altera a carga da Série 2 do `Búlgaro` para `12.5 kg`, adiciona uma 4ª série e escreve uma observação, **Então (Then)** as mudanças são salvas localmente na sessão `IN_PROGRESS`, o modelo `"Treino 1 — Quadríceps"` não é modificado e o Histórico/Gráficos ainda não contabilizam essa sessão.
  - **Dado (Given)** que o aplicativo é fechado e reaberto durante a sessão `IN_PROGRESS`, **Quando (When)** o usuário retorna à tela inicial, **Então (Then)** o app oferece retomar a sessão com todas as séries, alterações, marcações e observações preservadas.

---

## `FL-09` — Conclusão de Sessão via Check-in Atômico (`MOD-06`)

- **Pré-condições:** Sessão `IN_PROGRESS` aberta (`FL-08`).
- **Passo a passo:**
  1. Usuário toca em **"Concluir treino / Check-in"**.
  2. Sistema valida se existe ao menos 1 série marcada como concluída (`isCompleted = true`) com dados válidos.
  3. Se houver séries pendentes (`isCompleted = false`), exibe diálogo com 3 opções (`Voltar e revisar`, `Marcar pendentes como concluídas`, `Concluir apenas as séries marcadas`).
  4. Exibe tela/resumo final de Check-in: data (`YYYY-MM-DD`), horário (`startedAt`–`completedAt`), modelo de origem (quando houver), exercícios, séries executadas, volume total e observações.
  5. Usuário confirma **"Confirmar Check-in"**.
  6. Em **transação SQLite única**, o app grava sessão como `COMPLETED`, congela snapshots históricos, vincula ao dia no Calendário e, se houver `sourceTemplateId` e não for data retroativa, atualiza a `Referência Mais Recente` do modelo.
- **Casos extremos e erros:**
  - Nenhuma série marcada (`ERR-DOM-004`): bloqueia check-in e mantém `IN_PROGRESS`.
  - Check-in retroativo (`ERR-DOM-006`): salva no histórico/calendário sem regredir a Referência Mais Recente.
  - Duplo clique (`ERR-DOM-007`): idempotente, cria apenas 1 registro.
  - Erro SQLite (`ERR-INT-001`): rollback completo; sessão continua `IN_PROGRESS`.
- **Critérios Given / When / Then:**
  - **Dado (Given)** uma sessão vinculada a `"Treino 1 — Quadríceps"` com 9 séries concluídas hoje, **Quando (When)** o usuário confirma o Check-in, **Então (Then)** a sessão torna-se `COMPLETED` (imutável) com data, horário, exercícios, séries executadas, cargas, repetições e modelo de origem, aparece no Calendário de hoje e atualiza atomicamente a `Referência Mais Recente` do modelo.
  - **Dado (Given)** que ocorre uma falha simulada de gravação SQLite ao atualizar a referência do modelo durante o Check-in, **Quando (When)** a transação falha, **Então (Then)** toda a operação sofre rollback, a sessão continua `IN_PROGRESS` e a referência anterior permanece intacta.
  - **Dado (Given)** uma sessão com data anterior ao último check-in já existente do mesmo modelo, **Quando (When)** o usuário conclui o Check-in retroativo, **Então (Then)** a sessão entra no Histórico e no Calendário na data correta, mas a `Referência Mais Recente` do modelo não regride.

---

## `FL-10` — Organização do Calendário (Mensal/Semanal), Programações e Descanso (`MOD-07`)

- **Pré-condições:** Usuário acessa a aba `Calendário`.
- **Passo a passo:**
  1. Usuário visualiza o **calendário mensal** por padrão (com navegação entre meses e botão "Hoje").
  2. Pode alternar para a visão de **calendário semanal** (7 dias detalhados).
  3. Toca em uma data e seleciona **"Programar treino"**, escolhendo um modelo `ACTIVE` (ex.: `Treino 2 — Costas`) e definindo data única ou recorrência semanal.
  4. Ou seleciona **"Marcar dia de descanso"** (com observação opcional).
  5. Os indicadores visuais diferenciam claramente: `Programado`, `Realizado`, `Descanso` e `Misto` (ex.: programado + realizado, ou descanso + realizado).
- **Casos extremos e erros:**
  - Remover recorrência semanal altera apenas dias futuros não concluídos.
  - Concluir treino em dia marcado como descanso (`ERR-DOM-008`) preserva o check-in realizado e sinaliza sobreposição.
- **Critérios Given / When / Then:**
  - **Dado (Given)** que o usuário está na visão mensal, **Quando (When)** programa `"Treino 2 — Costas"` para toda quarta-feira e marca domingo como dia de descanso, **Então (Then)** quartas futuras exibem indicador de treino programado, domingos exibem indicador de descanso e nenhum deles é contabilizado como treino realizado.
  - **Dado (Given)** que domingo estava marcado como dia de descanso e o usuário concluiu um check-in no domingo, **Quando (When)** consulta o calendário, **Então (Then)** o domingo exibe o treino realizado preservado junto à sinalização de descanso.

---

## `FL-11` — Consulta de Histórico por Data no Calendário (`MOD-07`)

- **Pré-condições:** Existem sessões `COMPLETED` registradas em datas anteriores.
- **Passo a passo:**
  1. Na visão mensal ou semanal, o usuário toca em uma data com indicador de treino realizado.
  2. Abre o painel do dia exibindo: resumo de treinos programados, status de descanso e lista completa de **sessões concluídas** naquela data (suportando múltiplos treinos no mesmo dia).
  3. Usuário toca em uma sessão concluída para ver o histórico detalhado em **modo somente leitura**: data, horário, modelo de origem (ou avulso), exercícios, séries executadas, cargas, repetições, volume e observações.
- **Casos extremos e erros:**
  - Data sem nenhum registro: exibe estado vazio limpo com ações rápidas `"Programar treino"`, `"Marcar descanso"` e `"Registrar treino"`.
  - Tentativa de alterar sessão `COMPLETED` (`ERR-INT-002`): bloqueada, preservando imutabilidade.
- **Critérios Given / When / Then:**
  - **Dado (Given)** que o usuário concluiu 2 treinos na data `2026-12-20`, **Quando (When)** toca em `2026-12-20` no calendário, **Então (Then)** o painel lista os 2 check-ins com seus horários e permite abrir os detalhes completos e imutáveis de cada um.
  - **Dado (Given)** que um modelo usado em `2026-12-10` foi arquivado ou renomeado hoje, **Quando (When)** o usuário consulta `2026-12-10` no calendário, **Então (Then)** o histórico continua exibindo o título, exercícios e séries exatamente como foram executados em `2026-12-10`.

---

## `FL-12` — Análise de Evolução, Gráficos, Comparação e Progressão (`MOD-08`)

- **Pré-condições:** Usuário acessa `Análise` (offline).
- **Passo a passo:**
  1. Usuário seleciona um exercício (ex.: `Elevação pélvica`).
  2. Escolhe o período (`30d`, `90d`, `6m`, `1a`, `Tudo`).
  3. Visualiza os gráficos vetoriais locais (`react-native-svg`): **Evolução de Cargas**, **Repetições** e **Volume** (com destaque de repetições totais em exercícios `BODYWEIGHT`).
  4. Visualiza o bloco **Comparação entre Sessões** (padrão: última vs. penúltima, podendo trocar manualmente as datas), exibindo deltas absolutos e percentuais.
  5. Visualiza o bloco **Estimativa de Progressão & PRs**: recordes pessoais, tendência determinística (`Em alta`, `Estável`, `Em queda`) e 1RM estimado (Epley para `load > 0` e `1 <= reps <= 12`).
- **Casos extremos e erros:**
  - 0 ou 1 sessão (`ERR-DOM-009`): estados vazios/informativos sem inventar tendência ou gráfico enganoso.
  - Unidades mistas `kg` e `lb` (`ERR-DOM-010`): solicita filtro de unidade ou conversão explícita em vez de somar valores incompatíveis.
  - `reps > 12`: exibe `"1RM estimado não aplicável (>12 reps)"`.
- **Critérios Given / When / Then:**
  - **Dado (Given)** que `Elevação pélvica` tem 2 sessões `COMPLETED` (Semana 1: `3×10 @ 40 kg`, volume `1200 kg`; Semana 2: `3×10 @ 45 kg`, volume `1350 kg`) e 1 sessão `IN_PROGRESS` com `60 kg`, **Quando (When)** o usuário abre a análise do exercício, **Então (Then)** os gráficos e a comparação usam apenas as 2 sessões `COMPLETED` (ignorando `60 kg`), mostram variação de volume `+150 kg (+12,5%)` e tendência `"Em alta"`.
  - **Dado (Given)** um exercício com apenas 1 sessão concluída, **Quando (When)** o usuário abre a análise, **Então (Then)** o sistema exibe os dados dessa sessão única sem erro matemático e informa que é necessário ao menos 2 sessões para comparação e tendência.

---

## `FL-13` — Exportação de Backup Completo (JSON) e Exportação Analítica (CSV) (`MOD-09`)

- **Pré-condições:** Usuário acessa `Backup e Dados` (offline).
- **Passo a passo:**
  1. Para proteção total/migração, escolhe **"Exportar Backup Completo (JSON)"**.
     - Sistema lê consistentemente todas as tabelas, monta o JSON versionado com `counts` e `integrityHash`, valida antes de gravar e abre o seletor/compartilhamento local do sistema operacional.
  2. Para análise em planilha, escolhe **"Exportar CSV (Análise)"**.
     - Sistema exibe aviso de que CSV não substitui JSON para restauração completa, gera o arquivo UTF-8 com escape RFC 4180 e proteção contra CSV Injection e disponibiliza salvamento local.
  3. Ao final, exibe resumo com data, versão, formato e quantidade de registros exportados.
- **Casos extremos e erros:**
  - Sem espaço ou permissão negada (`ERR-BKP-005`): exibe mensagem clara sem travar nem alterar o banco.
  - Banco vazio (0 sessões): exporta JSON estruturalmente válido com arrays vazios e `counts = 0`.
- **Critérios Given / When / Then:**
  - **Dado (Given)** que o banco possui exercícios, modelos, referências, check-ins, programações e dias de descanso, **Quando (When)** o usuário toca em `"Exportar Backup Completo (JSON)"`, **Então (Then)** é gerado um arquivo JSON válido com metadados, `integrityHash` e todos os registros do banco, exibindo o resumo de contagens ao concluir.
  - **Dado (Given)** que uma observação de série começa com `"=SUM(A1:A2)"`, **Quando (When)** o usuário exporta CSV, **Então (Then)** a célula é neutralizada contra CSV Injection (prefixada com `'`) mantendo o arquivo seguro em planilhas.

---

## `FL-14` — Importação de Backup JSON com Validação e Prevenção de Duplicações (`MOD-09`)

- **Pré-condições:** Usuário possui um arquivo `.json` de backup no dispositivo e acessa `Backup e Dados`.
- **Passo a passo:**
  1. Usuário toca em **"Importar Backup (JSON)"** e seleciona o arquivo local.
  2. Sistema faz **100% da validação em memória** (sintaxe, `app === "AcadMarjor"`, compatibilidade de `schemaVersion`, `counts`, `integrityHash`, tipos, limites numéricos e foreign keys internas).
  3. Se inválido, exibe relatório de erros e encerra sem tocar no SQLite.
  4. Se válido, exibe **prévia de importação**: quantos registros são novos e quantos já existem (duplicados evitados).
  5. Usuário escolhe o modo:
     - **Mesclar sem duplicar** (padrão recomendado); ou
     - **Substituir dados atuais** (exige dupla confirmação explícita).
  6. Sistema executa a importação em **transação SQLite única**, recomputa com segurança a `Referência Mais Recente` de cada modelo pelo check-in mais recente e exibe o relatório final.
- **Casos extremos e erros:**
  - JSON corrompido/truncado (`ERR-BKP-001`), versão incompatível (`ERR-BKP-002`), hash divergente (`ERR-BKP-003`), foreign key quebrada (`ERR-BKP-004`): abortado sem modificar um único registro local.
  - Reimportação do mesmo backup (`ERR-BKP-006`): `0` novos registros duplicados.
  - Falha no meio da transação (`ERR-INT-001`): rollback integral da base local.
- **Critérios Given / When / Then:**
  - **Dado (Given)** que o usuário acabou de importar um backup válido com 50 registros, **Quando (When)** importa o exato mesmo arquivo novamente no modo `"Mesclar sem duplicar"`, **Então (Then)** o sistema detecta as 50 duplicidades, ignora-as com `ERR-BKP-006` informativo e resulta em zero registros duplicados.
  - **Dado (Given)** um arquivo JSON com `integrityHash` adulterado ou referência para `exerciseId` inexistente, **Quando (When)** o usuário tenta importá-lo, **Então (Then)** o sistema rejeita o arquivo com `ERR-BKP-003` ou `ERR-BKP-004` antes de qualquer gravação, preservando 100% dos dados locais atuais.
  - **Dado (Given)** que o usuário confirma dupla verificação no modo `"Substituir dados atuais"` e ocorre erro SQLite no meio da gravação, **Quando (When)** a transação falha, **Então (Then)** ocorre rollback total e o banco anterior permanece completamente íntegro.
