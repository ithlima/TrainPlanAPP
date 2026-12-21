# REQUIREMENTS — Requisitos Funcionais e Não-Funcionais

> **Projeto:** AcadMarjor
> **Missão:** Missão 002 (Especificação Funcional Completa — Módulos 1 a 9)
> **Status:** Aprovado para especificação (nenhum código implementado)
> **Documentos relacionados:** [PRODUCT_SPEC.md](./PRODUCT_SPEC.md) · [BUSINESS_RULES.md](./BUSINESS_RULES.md) · [USER_STORIES.md](./USER_STORIES.md) · [USER_FLOWS.md](./USER_FLOWS.md) · [ACCEPTANCE_CRITERIA.md](./ACCEPTANCE_CRITERIA.md) · [TRACEABILITY_MATRIX.md](./TRACEABILITY_MATRIX.md)

---

## 1. Escopo Geral e Anti-Escopo

Este documento detalha os requisitos funcionais granulares dos **9 módulos obrigatórios (`MOD-01` a `MOD-09`)** do AcadMarjor, mantendo rastreabilidade direta com os 18 requisitos macro (`RF-01` a `RF-18`) e os requisitos não-funcionais (`RNF-01` a `RNF-08`).

### Anti-Escopo Explícito
- Não gerar fichas ou treinos automaticamente por algoritmo ou IA.
- Não impor catálogo fechado obrigatório de exercícios.
- Não depender de internet, backend em nuvem, login online ou APIs pagas.
- Não sobrescrever histórico concluído nem misturar valores planejados com executados.

---

## 2. Requisitos Funcionais por Módulo

### Módulo 1 — Exercícios (`MOD-01`)

| ID | Macro | Requisito | Entradas / Saídas Esperadas | Prioridade |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-EX-01` | `RF-01` | Cadastrar exercício personalizado sem exigir lista pré-cadastrada fechada. | Entrada: dados do exercício. Saída: exercício persistido com ID único (UUID) e status `ACTIVE`. | Obrigatório |
| `REQ-EX-02` | `RF-01` | Definir **nome** do exercício (obrigatório, normalizado, sem duplicidade ativa por nome equivalente). | Entrada: texto com 2–80 caracteres. Saída: nome válido e salvo. | Obrigatório |
| `REQ-EX-03` | `RF-01` | Definir **grupo muscular** (opções sugeridas + entrada livre personalizada). | Entrada: seleção de lista sugerida (ex.: Quadríceps, Posteriores, Glúteos, Costas, Peito, Ombros, Bíceps, Tríceps, Abdômen, Panturrilhas, Corpo Inteiro) ou texto customizado. | Obrigatório |
| `REQ-EX-04` | `RF-01` | Definir **equipamento** (opções sugeridas + entrada livre personalizada). | Entrada: seleção (ex.: Barra, Halteres, Máquina, Cabo/Polia, Peso Corporal, Smith, Kettlebell, Elástico) ou texto customizado. | Obrigatório |
| `REQ-EX-05` | `RF-01` | Definir **modalidade de carga** e unidade padrão (`kg` ou `lb`). | Opções: `Carga Externa Total`, `Carga Unilateral/Por Lado`, `Peso Corporal`, `Peso Corporal + Carga Adicional`, `Assistido/Contrapeso`. | Obrigatório |
| `REQ-EX-06` | `RF-01`, `RF-14` | Editar exercícios existentes (nome, grupo muscular, equipamento, modalidade, unidade padrão) sem afetar sessões já concluídas. | Saída: cadastro atualizado; snapshots históricos permanecem inalterados. | Obrigatório |
| `REQ-EX-07` | `RF-01`, `RF-14` | Arquivar e desarquivar exercícios (sem exclusão física destrutiva). | Status alterna entre `ACTIVE` e `ARCHIVED`; exercícios arquivados somem dos seletores padrão mas preservam integridade histórica e em modelos existentes. | Obrigatório |
| `REQ-EX-08` | `RF-01` | Pesquisar e filtrar exercícios por nome (insensível a maiúsculas/acentos), grupo muscular, equipamento e status (ativos/arquivados). | Saída: lista filtrada e ordenada alfabeticamente em tempo local. | Obrigatório |
| `REQ-EX-09` | `RF-01`, `RF-03` | Selecionar exercícios durante a montagem de modelos ou sessões, incluindo criação **inline** de novo exercício sem sair do fluxo nem perder o formulário. | Saída: exercício recém-criado já volta selecionado na lista de origem. | Obrigatório |

### Módulo 2 — Criação de Modelos (`MOD-02`)

O formulário deve cumprir estritamente o fluxo de **12 passos** e o exemplo canônico `Treino 1 — Quadríceps` (descritos em [002-modulo-criacao-modelos.md](./specs/002-modulo-criacao-modelos.md) e [USER_FLOWS.md](./USER_FLOWS.md)).

| ID | Macro | Requisito | Entradas / Saídas Esperadas | Prioridade |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-CM-01` | `RF-02`, `RF-03` | Iniciar fluxo de criação pela ação **"Criar treino"**, abrindo formulário estruturado. | Saída: tela de formulário em modo `DRAFT` (novo ou retomado). | Obrigatório |
| `REQ-CM-02` | `RF-02`, `RF-03` | Exibir campo obrigatório **"Título do treino"** (ex.: `Treino 1 — Quadríceps`). | Entrada: texto com 2–100 caracteres (trim aplicado). | Obrigatório |
| `REQ-CM-03` | `RF-03`, `RF-04` | Exibir abaixo do título a ação **"Adicionar exercícios"**, permitindo selecionar exercícios cadastrados ou cadastrar novos inline. | Sem limite fixo artificial de quantidade de exercícios no modelo. | Obrigatório |
| `REQ-CM-04` | `RF-04` | Exibir os exercícios adicionados em **lista numerada e ordenável** (1, 2, 3...), permitindo reordenação e remoção com renumeração contínua. | Ordem persistida deterministicamente (`position = 1..N`). | Obrigatório |
| `REQ-CM-05` | `RF-03`, `RF-05` | Ao tocar em um exercício da lista, abrir tela/painel de configuração de detalhes daquele exercício dentro do modelo. | Permite configurar séries e voltar à lista preservando alterações. | Obrigatório |
| `REQ-CM-06` | `RF-05`, `RF-06`, `RF-07` | Configurar individualmente cada série informando: **número da série**, **quantidade de repetições** e **carga** com unidade identificável (`kg`/`lb`). | Cada série mantém registro independente (`setNumber`, `plannedReps`, `plannedLoad`, `loadUnit`). | Obrigatório |
| `REQ-CM-07` | `RF-05` | Adicionar, remover e reordenar séries dentro de cada exercício, preservando a ordem exata e permitindo quantidades diferentes entre exercícios. | Séries renumeradas automaticamente `1..M` após remoção ou reordenação. | Obrigatório |
| `REQ-CM-08` | `RF-06`, `RF-07` | Validar tipos e limites: repetições **inteiras positivas (`>= 1`)** e cargas **decimais não negativas (`>= 0`)** com unidade explícita. | Aceita `,` ou `.` como separador decimal e normaliza até 2 casas decimais. | Obrigatório |
| `REQ-CM-09` | `RF-03`, `RF-08` | Permitir **salvar como rascunho (`DRAFT`)** mesmo incompleto (ex.: sem séries preenchidas ou sem exercícios), sem perda de dados ao sair/fechar o app. | Saída: modelo em status `DRAFT`, oculto dos seletores de sessão até ser finalizado. | Obrigatório |
| `REQ-CM-10` | `RF-02`, `RF-08` | Validar integralmente todas as regras ao tocar em **"Salvar treino"** (título obrigatório, `>= 1` exercício, `>= 1` série por exercício, repetições e cargas válidas). | Se inválido, destaca exatamente os campos/exercícios pendentes sem apagar dados digitados. | Obrigatório |
| `REQ-CM-11` | `RF-08`, `RF-09` | Persistir o modelo validado como ficha reutilizável (`status = ACTIVE`) de forma transacional no SQLite. | Modelo fica imediatamente disponível em Modelos Salvos e no Registro de Treinos. | Obrigatório |
| `REQ-CM-12` | `RF-05`, `RF-06`, `RF-07` | Suportar configurações heterogêneas reais (ex.: `Búlgaro` com 12/12/10 reps a 10 kg; `Elevação pélvica` com 12/10/10 reps a 40 kg; `Cadeira extensora` com 15/12/12 reps a 25 kg). | Nenhuma alteração em uma série ou exercício propaga mudança indesejada para outro. | Obrigatório |

### Módulo 3 — Modelos Salvos (`MOD-03`)

Biblioteca de organização dos modelos do usuário, suportando exemplos como `Treino 1 — Quadríceps`, `Treino 2 — Costas` e `Treino 3 — Peito e Tríceps`.

| ID | Macro | Requisito | Entradas / Saídas Esperadas | Prioridade |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-MS-01` | `RF-02`, `RF-08` | Listar e consultar biblioteca de modelos salvos (separando claramente `Ativos`, `Rascunhos` e `Arquivados`). | Exibe título, quantidade de exercícios, total de séries planejadas e data do último check-in (quando houver). | Obrigatório |
| `REQ-MS-02` | `RF-02` | Pesquisar modelos por título ou por nome de exercício contido no modelo. | Filtro local instantâneo (insensível a maiúsculas/acentos). | Obrigatório |
| `REQ-MS-03` | `RF-02`, `RF-14` | Editar modelos existentes usando o mesmo formulário do Módulo 2, **sem nunca alterar sessões antigas** já registradas. | Alterações afetam somente a definição planejada futura do modelo. | Obrigatório |
| `REQ-MS-04` | `RF-02`, `RF-09` | Duplicar um modelo existente gerando nova ficha independente com novo UUID, cópia da lista de exercícios/séries e sufixo `(cópia)`. | Novo modelo nasce sem histórico e sem Referência Mais Recente herdada. | Obrigatório |
| `REQ-MS-05` | `RF-02`, `RF-14` | Arquivar e desarquivar modelos sem exclusão destrutiva nem perda de histórico vinculado. | Modelos arquivados deixam de aparecer nos seletores ativos, mas permanecem visíveis no filtro de arquivados e preservam referência nas sessões antigas. | Obrigatório |
| `REQ-MS-06` | `RF-09` | Reutilizar qualquer modelo ativo diretamente pela biblioteca para iniciar uma nova sessão. | Aciona o fluxo de abertura de sessão do Módulo 4 (`Adicionar treino`). | Obrigatório |
| `REQ-MS-07` | `RF-13`, `RF-14` | Visualizar os **últimos resultados executados** (`Referência Mais Recente`) associados ao modelo, identificando data/hora do último check-in e distinguindo claramente valores **planejados** vs. **último executado**. | Se o modelo nunca teve check-in, exibe estado informativo "Sem execuções registradas". | Obrigatório |
| `REQ-MS-08` | `RF-08` | Retomar, editar ou descartar (com confirmação) modelos salvos como rascunho (`DRAFT`). | Descarte de rascunho nunca afeta modelos ativos ou histórico. | Obrigatório |

### Módulo 4 — Registro de Treinos (`MOD-04`)

| ID | Macro | Requisito | Entradas / Saídas Esperadas | Prioridade |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-RT-01` | `RF-10` | Disponibilizar a opção **"Adicionar novo treino"**: montar e iniciar uma sessão completamente **do zero**, sem exigir modelo existente. | Cria sessão `IN_PROGRESS` com `sourceTemplateId = null`, título editável (opcional/padrão com data) e lista inicialmente vazia de exercícios. | Obrigatório |
| `REQ-RT-02` | `RF-09`, `RF-13` | Disponibilizar a opção **"Adicionar treino"**: selecionar um modelo salvo ativo e iniciar uma nova sessão com seus exercícios e séries já preenchidos. | Cria sessão `IN_PROGRESS` por **snapshot** vinculado a `sourceTemplateId` e snapshot do título do modelo. | Obrigatório |
| `REQ-RT-03` | `RF-13` | Na opção "Adicionar treino", pré-preencher cada série usando a **Referência Mais Recente** do modelo quando disponível; caso contrário, usar os valores **planejados** do modelo. | Exibe de forma clara a origem do pré-preenchimento (sem gravar como executado até confirmação/check-in). | Obrigatório |
| `REQ-RT-04` | `RF-10`, `RF-11` |Permitir escolher ou ajustar a data civil (`YYYY-MM-DD`) e horário inicial da sessão (padrão: agora), suportando registro retroativo quando necessário. | Garante coerência com o calendário e regra de atualização da referência apenas pelo check-in mais recente. | Obrigatório |
| `REQ-RT-05` | `RF-10`, `RF-11` | Detectar se já existe sessão `IN_PROGRESS` e oferecer escolha explícita: **Retomar sessão atual**, **Concluir** ou **Descartar e iniciar nova** (com confirmação). | Impede perda acidental de dados de uma sessão em andamento. | Obrigatório |

### Módulo 5 — Execução (`MOD-05`)

| ID | Macro | Requisito | Entradas / Saídas Esperadas | Prioridade |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-EXS-01` | `RF-11` | Editar livremente a **carga de cada série** durante a execução, mantendo individualidade por série e unidade visível (`kg`/`lb`). | Valida decimal `>= 0` (permite `0` para peso corporal/assistido). | Obrigatório |
| `REQ-EXS-02` | `RF-11` | Editar livremente as **repetições de cada série** durante a execução. | Valida inteiro positivo `>= 1`. | Obrigatório |
| `REQ-EXS-03` | `RF-11` | Alterar a **quantidade e ordem de séries** (adicionar nova série, remover série, reordenar) e adicionar/remover exercícios **apenas nesta sessão**. | Renumera `1..M`; nunca altera o modelo base. | Obrigatório |
| `REQ-EXS-04` | `RF-11`, `RF-12` | Permitir marcar/desmarcar cada série como **concluída (`executed`)**, separando séries efetivamente feitas de séries apenas sugeridas/planejadas. | Exibe contador de progresso (ex.: `6/9 séries concluídas`). | Obrigatório |
| `REQ-EXS-05` | `RF-11` | Registrar **observações** opcionais da sessão inteira, por exercício e/ou por série (limite seguro de caracteres). | Observações persistem no snapshot histórico após check-in. | Obrigatório |
| `REQ-EXS-06` | `RF-11` | Salvar automaticamente (`auto-save` local no SQLite) qualquer alteração na sessão `IN_PROGRESS`, permitindo sair do app e retomar exatamente do mesmo ponto. | Nenhuma alteração em `IN_PROGRESS` é contabilizada em Histórico, Calendário de realizados, Gráficos ou Referência Mais Recente antes do Check-in. | Obrigatório |

### Módulo 6 — Check-in (`MOD-06`)

| ID | Macro | Requisito | Entradas / Saídas Esperadas | Prioridade |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-CHK-01` | `RF-12` | Permitir concluir uma sessão `IN_PROGRESS` pela ação explícita **"Check-in / Concluir treino"**, exibindo resumo de confirmação antes de gravar. | Mostra data, horário, exercícios, séries concluídas, volume total e se há séries pendentes não marcadas. | Obrigatório |
| `REQ-CHK-02` | `RF-12`, `RF-14` | Registrar no check-in: **data civil local (`YYYY-MM-DD`)**, **horário (`startedAt`, `completedAt`)**, **exercícios (snapshot)**, **séries executadas**, **cargas**, **repetições**, **unidade**, **observações** e **modelo de origem** (`sourceTemplateId` + `sourceTemplateTitleSnapshot`, quando houver). | Dados gravados em estado imutável (`COMPLETED`). | Obrigatório |
| `REQ-CHK-03` | `RF-12` | Tratar séries não marcadas como concluídas no momento do check-in oferecendo escolha explícita ao usuário: **Voltar para concluir**, **Marcar todas como feitas** ou **Concluir apenas as séries marcadas**. | Nenhuma série não executada é registrada silenciosamente como feita. | Obrigatório |
| `REQ-CHK-04` | `RF-12` | Exigir pelo menos **1 exercício** com pelo menos **1 série efetivamente concluída e válida** para permitir check-in. | Bloqueia check-in vazio com erro claro e mantém sessão `IN_PROGRESS`. | Obrigatório |
| `REQ-CHK-05` | `RF-13` | Atualizar automaticamente a **Referência Mais Recente** do modelo vinculado **somente dentro da transação atômica do Check-in** e quando a sessão for a conclusão cronologicamente mais recente daquele modelo. | Próxima abertura do modelo via `Adicionar treino` já recebe os últimos resultados executados. | Obrigatório |
| `REQ-CHK-06` | `RF-12`, `RF-13` | Garantir **atomicidade ACID** no SQLite: sessão `COMPLETED`, snapshot histórico, vínculo com agendamento (se houver) e atualização da Referência Mais Recente são confirmados juntos ou revertidos integralmente em erro. | Zero estado parcial ou inconsistente. | Obrigatório |
| `REQ-CHK-07` | `RF-12`, `RF-14` | Garantir imutabilidade após check-in: o registro concluído fica em modo **somente leitura** e nunca é sobrescrito por novos check-ins ou edições futuras de modelos. | Seção de Histórico exibe selo/data de check-in concluído. | Obrigatório |

### Módulo 7 — Calendário (`MOD-07`)

| ID | Macro | Requisito | Entradas / Saídas Esperadas | Prioridade |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-CAL-01` | `RF-17` | Exibir visão de **calendário mensal** com navegação entre meses, atalho "Hoje" e indicadores visuais distintos por dia (programado, realizado, descanso, misto). | Usa data civil local `YYYY-MM-DD` sem desvio de fuso horário. | Obrigatório |
| `REQ-CAL-02` | `RF-17` | Exibir visão de **calendário semanal** detalhada (7 dias) permitindo alternar rapidamente entre Mensal e Semanal. | Mostra título dos treinos programados/realizados e status de descanso em cada dia da semana. | Obrigatório |
| `REQ-CAL-03` | `RF-17` | Permitir **programar modelos de treino** em datas específicas ou em recorrência semanal (ex.: segundas = `Treino 1 — Quadríceps`), bem como remover/reagendar programações futuras. | Programação é apenas planejamento; não gera histórico nem check-in automático. | Obrigatório |
| `REQ-CAL-04` | `RF-12`, `RF-17` | Exibir automaticamente **treinos realizados** nos dias em que houve check-in concluído (inclusive múltiplos treinos no mesmo dia). | Distinção visual inequívoca entre *programado* e *realizado*. | Obrigatório |
| `REQ-CAL-05` | `RF-17` | Permitir marcar e desmarcar **dias de descanso** no calendário (com rótulo/observação opcional). | Se houver check-in no mesmo dia, o dia exibe ambos os estados sem ocultar o treino realizado. | Obrigatório |
| `REQ-CAL-06` | `RF-14`, `RF-17` | Permitir tocar em qualquer data para abrir o painel do dia e acessar o **histórico completo** das sessões concluídas naquela data (ou iniciar treino programado). | Exibe exercícios, séries executadas, cargas, repetições, horário e observações em modo leitura. | Obrigatório |
| `REQ-CAL-07` | `RF-17` | Exibir resumo rápido do período (ex.: treinos realizados no mês/semana, dias de descanso marcados, programações cumpridas). | Cálculo puramente local e determinístico sobre dados do SQLite. | Obrigatório |

### Módulo 8 — Análise (`MOD-08`)

| ID | Macro | Requisito | Entradas / Saídas Esperadas | Prioridade |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-ANA-01` | `RF-15`, `RF-16` | Exibir **evolução por exercício** selecionado pelo usuário ao longo do tempo (filtros de período: 30d, 90d, 6m, 1a, Tudo), usando apenas sessões `COMPLETED`. | Valores planejados ou sessões `IN_PROGRESS` nunca entram nos gráficos ou métricas. | Obrigatório |
| `REQ-ANA-02` | `RF-15` | Renderizar gráficos vetoriais locais (`react-native-svg`) de **evolução de cargas** (carga máxima e carga média das séries executadas por sessão). | Separar ou sinalizar quando houver mistura de unidades (`kg` vs. `lb`). | Obrigatório |
| `REQ-ANA-03` | `RF-15`, `RF-16` | Exibir evolução de **repetições** (total de reps na sessão, reps da melhor série e média de reps por série). | Trata explicitamente 0 pontos, 1 ponto e múltiplas sessões. | Obrigatório |
| `REQ-ANA-04` | `RF-15`, `RF-16` | Exibir **volume de treino** por sessão (`Σ carga × repetições` para séries executadas com carga `> 0`) e indicar volume total em repetições quando modalidade for `Peso Corporal` com carga `0`. | Evita gráficos enganosos zerados para exercícios de peso corporal. | Obrigatório |
| `REQ-ANA-05` | `RF-16` | Permitir **comparação entre duas sessões** concluídas do mesmo exercício (padrão: última vs. penúltima, com seleção livre), exibindo delta absoluto e percentual de carga máxima, repetições totais, volume e série a série. | Exibe mensagem clara quando houver menos de 2 sessões. | Obrigatório |
| `REQ-ANA-06` | `RF-16` | Calcular **estimativa determinística de progressão** local (sem IA paga/nuvem): tendência recente (em alta, estável, em queda), recordes pessoais (PR de carga, PR de reps na mesma carga, PR de volume) e 1RM estimado (fórmula de Epley para séries `load > 0` e `1 <= reps <= 12`). | Sempre identificada como **estimativa matemática** com fórmula transparente e aviso de mínimo de sessões. | Obrigatório |
| `REQ-ANA-07` | `RF-15`, `RF-16` | Garantir execução 100% offline em funções puras na camada de domínio (`src/domain/`), auditáveis por testes unitários. | Nenhuma chamada de rede ou serviço externo. | Obrigatório |

### Módulo 9 — Backup (`MOD-09`)

| ID | Macro | Requisito | Entradas / Saídas Esperadas | Prioridade |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-BKP-01` | `RF-18` | Exportar **backup completo em JSON** versionado (lossless), contendo metadados (`app`, `schemaVersion`, `backupVersion`, `exportedAt`, `counts`, `integrityHash`) e todas as entidades (exercícios, modelos, séries planejadas, referências mais recentes, sessões e snapshots históricos, programações e dias de descanso). | Arquivo salvo/compartilhado localmente sob controle do usuário. | Obrigatório |
| `REQ-BKP-02` | `RF-18` | Exportar **CSV** quando apropriado para análise em planilhas (ex.: histórico de séries executadas e resumo de sessões/modelos), com UTF-8, escape RFC 4180 e neutralização contra CSV Injection. | Interface deixa explícito que CSV é para consulta/análise e **não** substitui o JSON para restauração completa. | Obrigatório |
| `REQ-BKP-03` | `RF-18` | Importar arquivo de backup **JSON** selecionado localmente pelo usuário no dispositivo. | Rejeita arquivos de extensão/formato não suportado sem modificar o banco. | Obrigatório |
| `REQ-BKP-04` | `RF-18` | **Validar integralmente** o backup antes de qualquer escrita: sintaxe JSON, versão de schema compatível, campos obrigatórios, tipos, faixas numéricas (`reps >= 1`, `load >= 0`), datas válidas, integridade referencial interna e checksum (`integrityHash`). | Em caso de falha, exibe relatório detalhado dos erros e mantém banco local intacto. | Obrigatório |
| `REQ-BKP-05` | `RF-18` | **Evitar duplicações** durante a importação: modo padrão **Mesclar sem duplicar** (com prévia de novos vs. já existentes por UUID e assinatura canônica de check-in) e modo opcional **Substituir dados atuais** (somente após confirmação dupla explícita). | Reimportar o mesmo backup duas vezes seguidas resulta em **0 registros duplicados**. | Obrigatório |
| `REQ-BKP-06` | `RF-18` | **Preservar integridade** em todas as operações de importação através de **transação SQLite única** (rollback total em qualquer erro durante a gravação) e recomputação segura da `Referência Mais Recente` apenas pelo check-in cronologicamente mais recente de cada modelo. | Nunca deixa banco pela metade nem sobrescreve sessões históricas existentes. | Obrigatório |
| `REQ-BKP-07` | `RF-18` | Exibir resumo pós-exportação e pós-importação (data, versão, total de registros exportados/importados/ignorados/erros). | Facilita conferência imediata pelo usuário. | Obrigatório |

---

## 3. Requisitos Não-Funcionais (`RNF`)

| ID | Categoria | Descrição | Verificação Planejada |
| :--- | :--- | :--- | :--- |
| `RNF-01` | Custo Zero | Zero serviços pagos, APIs comerciais, assinaturas ou nuvem obrigatória. | Auditoria de dependências e ADRs (`ADR-0001`). |
| `RNF-02` | Offline-First | 100% dos 9 módulos operam sem conexão de rede. | Testes em modo avião / sem rede. |
| `RNF-03` | Integridade | `PRAGMA foreign_keys = ON`, migrações SQL versionadas, snapshots imutáveis e transações ACID. | Suíte de integridade do Harness (Portão 5). |
| `RNF-04` | Arquitetura e Tipagem | Separação UI / Serviços / Domínio / Persistência e TypeScript `strict` (zero `any`). | Lint de fronteiras e `tsc --noEmit` (Portões 2 e 3). |
| `RNF-05` | Compatibilidade Mobile | iOS e Android sobre Expo SDK 58 estável e motor Hermes, usando `react-native-svg`. | `expo-doctor` + testes RNTL (Portões 4 e 6). |
| `RNF-06` | Privacidade | Dados residem apenas no dispositivo local até exportação manual pelo usuário. | Ausência de telemetria e sincronização externa. |
| `RNF-07` | Usabilidade e Acessibilidade | Controles com rótulos acessíveis (`accessibilityLabel`/`Role`), teclado numérico adequado para cargas/reps e mensagens de erro claras em pt-BR. | Testes RNTL orientados a acessibilidade. |
| `RNF-08` | Performance Local | Listagens, pesquisas, calendário mensal e gráficos executam com resposta fluida offline em bancos com centenas de sessões. | Consultas SQL indexadas e cálculos em funções puras eficientes. |
