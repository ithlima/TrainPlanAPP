# USER_STORIES — Histórias de Usuário

> **Projeto:** AcadMarjor
> **Missão:** Missão 002 (Especificação Funcional Completa — Módulos 1 a 9)
> **Status:** Aprovado para especificação (nenhum código implementado)
> **Documentos relacionados:** [REQUIREMENTS.md](./REQUIREMENTS.md) · [BUSINESS_RULES.md](./BUSINESS_RULES.md) · [USER_FLOWS.md](./USER_FLOWS.md) · [ACCEPTANCE_CRITERIA.md](./ACCEPTANCE_CRITERIA.md)

---

## Módulo 1 — Exercícios (`MOD-01`)

| ID | Título | História de Usuário (*Como / Quero / Para*) | Requisitos | Regras | Critérios |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `US-01.1` | Cadastrar exercício personalizado | **Como** praticante de musculação, **quero** cadastrar meus próprios exercícios informando nome, grupo muscular, equipamento, modalidade de carga e unidade padrão, **para** não depender de uma lista fixa limitada. | `REQ-EX-01..05` | `RN-M01-01..04` | `CA-M01-01`, `CA-M01-02`, `CA-M01-07` |
| `US-01.2` | Editar exercício sem afetar histórico | **Como** usuário, **quero** editar os dados de um exercício já cadastrado, **para** corrigir nome, grupo, equipamento ou modalidade sem alterar meus treinos passados. | `REQ-EX-06` | `RN-GLB-01`, `RN-M01-01..04` | `CA-M01-03` |
| `US-01.3` | Arquivar e reativar exercícios | **Como** usuário, **quero** arquivar exercícios que não uso mais (e reativá-los se precisar), **para** manter a lista limpa sem perder meu histórico. | `REQ-EX-07` | `RN-M01-05`, `RN-M01-06` | `CA-M01-04`, `CA-M01-08` |
| `US-01.4` | Pesquisar e filtrar exercícios | **Como** usuário, **quero** pesquisar exercícios por nome e filtrar por grupo muscular, equipamento ou status, **para** encontrar rapidamente o movimento desejado. | `REQ-EX-08` | `RN-M01-05` | `CA-M01-05` |
| `US-01.5` | Selecionar ou criar exercício durante montagem | **Como** usuário montando um treino, **quero** selecionar exercícios existentes ou cadastrar um novo exercício na hora, **para** não perder o ritmo nem o formulário preenchido. | `REQ-EX-09` | `RN-M01-07` | `CA-M01-06` |

## Módulo 2 — Criação de Modelos (`MOD-02`)

| ID | Título | História de Usuário | Requisitos | Regras | Critérios |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `US-02.1` | Montar modelo por formulário | **Como** usuário, **quero** tocar em "Criar treino", informar o título (ex.: `Treino 1 — Quadríceps`) e adicionar quantos exercícios eu quiser, **para** montar minhas próprias fichas reutilizáveis. | `REQ-CM-01..04` | `RN-GLB-07`, `RN-M02-01..02`, `RN-M02-06` | `CA-M02-01` |
| `US-02.2` | Configurar séries individualmente | **Como** usuário, **quero** tocar em cada exercício da lista e configurar individualmente o número da série, repetições e carga (com unidade), **para** registrar fichas reais como `Búlgaro`, `Elevação pélvica` e `Cadeira extensora`. | `REQ-CM-05`, `REQ-CM-06`, `REQ-CM-12` | `RN-GLB-05`, `RN-M02-03..06` | `CA-M02-01`, `CA-M02-02` |
| `US-02.3` | Adicionar, remover e reordenar exercícios e séries | **Como** usuário, **quero** adicionar, remover e reordenar exercícios e séries dentro do formulário, **para** preservar exatamente a sequência do meu treino. | `REQ-CM-04`, `REQ-CM-07` | `RN-M02-07`, `RN-M02-09` | `CA-M02-03` |
| `US-02.4` | Salvar como rascunho | **Como** usuário, **quero** salvar um modelo incompleto como rascunho e continuar depois, **para** não perder o que já configurei se precisar sair do aplicativo. | `REQ-CM-09` | `RN-M02-08` | `CA-M02-04` |
| `US-02.5` | Validar e salvar modelo reutilizável | **Como** usuário, **quero** que o formulário valide título, exercícios, séries, repetições inteiras positivas e cargas decimais não negativas antes de salvar, **para** garantir fichas consistentes e reutilizáveis. | `REQ-CM-08`, `REQ-CM-10`, `REQ-CM-11` | `RN-M02-01..05` | `CA-M02-05..08` |

## Módulo 3 — Modelos Salvos (`MOD-03`)

| ID | Título | História de Usuário | Requisitos | Regras | Critérios |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `US-03.1` | Consultar e pesquisar biblioteca | **Como** usuário, **quero** consultar e pesquisar minha biblioteca de modelos (como `Treino 1 — Quadríceps`, `Treino 2 — Costas`, `Treino 3 — Peito e Tríceps`), **para** organizar e encontrar rapidamente minhas fichas. | `REQ-MS-01`, `REQ-MS-02` | `RN-M03-01` | `CA-M03-01` |
| `US-03.2` | Visualizar últimos resultados do modelo | **Como** usuário, **quero** ver os últimos resultados executados de cada modelo separados dos valores planejados, **para** acompanhar rapidamente minha evolução antes do próximo treino. | `REQ-MS-07` | `RN-GLB-03`, `RN-M03-05` | `CA-M03-02` |
| `US-03.3` | Editar modelo sem afetar histórico | **Como** usuário, **quero** editar um modelo salvo quando minha ficha mudar, **para** atualizar meus treinos futuros sem alterar sessões já realizadas. | `REQ-MS-03` | `RN-GLB-02`, `RN-M03-02` | `CA-M03-03` |
| `US-03.4` | Duplicar modelo | **Como** usuário, **quero** duplicar um modelo existente, **para** criar variações (ex.: Treino A2) aproveitando a base sem misturar referências. | `REQ-MS-04` | `RN-M03-03` | `CA-M03-04` |
| `US-03.5` | Arquivar, desarquivar e reutilizar modelos | **Como** usuário, **quero** arquivar fichas antigas, retomá-las quando quiser e reutilizar modelos ativos com um toque, **para** manter a biblioteca organizada e iniciar treinos rapidamente. | `REQ-MS-05`, `REQ-MS-06`, `REQ-MS-08` | `RN-M03-01`, `RN-M03-04` | `CA-M03-05`, `CA-M03-06` |

## Módulo 4 — Registro de Treinos (`MOD-04`)

| ID | Título | História de Usuário | Requisitos | Regras | Critérios |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `US-04.1` | Adicionar novo treino do zero | **Como** usuário, **quero** escolher "Adicionar novo treino" e montar uma sessão do zero sem modelo, **para** registrar treinos avulsos ou livres. | `REQ-RT-01`, `REQ-RT-04` | `RN-M04-01`, `RN-M04-04` | `CA-M04-01` |
| `US-04.2` | Adicionar treino a partir de modelo | **Como** usuário, **quero** escolher "Adicionar treino" e selecionar um modelo salvo já pré-preenchido com seus exercícios e séries, **para** iniciar o treino rapidamente. | `REQ-RT-02`, `REQ-RT-03` | `RN-M04-01`, `RN-M04-02` | `CA-M04-02`, `CA-M04-03` |
| `US-04.3` | Proteger sessão já em andamento | **Como** usuário, **quero** ser avisado se já houver uma sessão em andamento ao tentar iniciar outra, **para** não perder acidentalmente o que já registrei. | `REQ-RT-05` | `RN-M04-03` | `CA-M04-04`, `CA-M04-05` |

## Módulo 5 — Execução (`MOD-05`)

| ID | Título | História de Usuário | Requisitos | Regras | Critérios |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `US-05.1` | Ajustar carga e repetições em cada série | **Como** usuário treinando, **quero** alterar carga e repetições de cada série individualmente durante a execução, **para** registrar exatamente o que executei. | `REQ-EXS-01`, `REQ-EXS-02` | `RN-GLB-05`, `RN-M05-01`, `RN-M05-02` | `CA-M05-01`, `CA-M05-05` |
| `US-05.2` | Alterar quantidade de séries e exercícios | **Como** usuário treinando, **quero** adicionar ou remover séries (e exercícios) apenas nesta sessão, **para** adaptar o treino ao meu dia sem mudar minha ficha fixa. | `REQ-EXS-03` | `RN-GLB-02`, `RN-M05-01` | `CA-M05-02` |
| `US-05.3` | Marcar séries concluídas e anotar observações | **Como** usuário treinando, **quero** marcar séries concluídas e registrar observações sobre execução/sensação, **para** diferenciar o que realmente fiz do que ficou pendente. | `REQ-EXS-04`, `REQ-EXS-05` | `RN-GLB-03`, `RN-M05-02`, `RN-M05-03` | `CA-M05-03` |
| `US-05.4` | Auto-save contínuo durante o treino | **Como** usuário treinando, **quero** que tudo seja salvo automaticamente localmente enquanto executo o treino, **para** retomar exatamente de onde parei se o app fechar. | `REQ-EXS-06` | `RN-M05-04`, `RN-M05-05` | `CA-M05-04`, `CA-M05-06` |

## Módulo 6 — Check-in (`MOD-06`)

| ID | Título | História de Usuário | Requisitos | Regras | Critérios |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `US-06.1` | Concluir sessão via check-in | **Como** usuário, **quero** concluir minha sessão registrando data, horário, exercícios, séries executadas, cargas, repetições e modelo de origem (quando houver), **para** consolidar meu histórico de forma definitiva. | `REQ-CHK-01`, `REQ-CHK-02`, `REQ-CHK-07` | `RN-GLB-01`, `RN-M06-03` | `CA-M06-01`, `CA-M06-02` |
| `US-06.2` | Revisar séries pendentes antes do check-in | **Como** usuário, **quero** escolher o que fazer se houver séries não marcadas ao finalizar, **para** nunca registrar como feito algo que não executei. | `REQ-CHK-03`, `REQ-CHK-04` | `RN-M06-01`, `RN-M06-02` | `CA-M06-03`, `CA-M06-04` |
| `US-06.3` | Atualizar referência do modelo automaticamente | **Como** usuário, **quero** que a Referência Mais Recente do modelo seja atualizada automaticamente no check-in (de forma atômica e sem regredir por datas retroativas), **para** já começar o próximo treino com meus últimos resultados reais. | `REQ-CHK-05`, `REQ-CHK-06` | `RN-GLB-04`, `RN-GLB-06`, `RN-M06-04`, `RN-M06-05` | `CA-M06-05`, `CA-M06-06`, `CA-M06-07` |

## Módulo 7 — Calendário (`MOD-07`)

| ID | Título | História de Usuário | Requisitos | Regras | Critérios |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `US-07.1` | Alternar entre visão mensal e semanal | **Como** usuário, **quero** visualizar meus treinos em calendário mensal e semanal, **para** acompanhar minha rotina com clareza no estilo GymRats. | `REQ-CAL-01`, `REQ-CAL-02`, `REQ-CAL-07` | `RN-M07-01`, `RN-M07-02` | `CA-M07-01` |
| `US-07.2` | Programar modelos e marcar dias de descanso | **Como** usuário, **quero** programar meus modelos em datas ou recorrência semanal e marcar dias de descanso, **para** planejar minha semana sem confundir planejamento com execução. | `REQ-CAL-03`, `REQ-CAL-05` | `RN-M07-03`, `RN-M07-05`, `RN-M07-06` | `CA-M07-02`, `CA-M07-03`, `CA-M07-05` |
| `US-07.3` | Consultar treinos realizados e histórico por data | **Como** usuário, **quero** ver os dias com check-in e tocar em qualquer data para inspecionar o histórico completo daquele dia, **para** revisar meus treinos anteriores facilmente. | `REQ-CAL-04`, `REQ-CAL-06` | `RN-M07-04`, `RN-M07-07` | `CA-M07-04`, `CA-M07-06` |

## Módulo 8 — Análise (`MOD-08`)

| ID | Título | História de Usuário | Requisitos | Regras | Critérios |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `US-08.1` | Visualizar evolução e gráficos por exercício | **Como** usuário, **quero** selecionar um exercício e ver gráficos de evolução de carga, repetições e volume ao longo do tempo, **para** saber se estou progredindo de verdade. | `REQ-ANA-01..04`, `REQ-ANA-07` | `RN-M08-01..03` | `CA-M08-01`, `CA-M08-02`, `CA-M08-05` |
| `US-08.2` | Comparar duas sessões | **Como** usuário, **quero** comparar duas sessões concluídas do mesmo exercício, **para** enxergar exatamente o que aumentou ou diminuiu em carga, repetições e volume. | `REQ-ANA-05` | `RN-M08-02`, `RN-M08-04` | `CA-M08-03` |
| `US-08.3` | Consultar estimativa de progressão e PRs | **Como** usuário, **quero** ver recordes pessoais (PRs), tendência recente e 1RM estimado calculados localmente, **para** orientar minha progressão sem custo nem internet. | `REQ-ANA-06`, `REQ-ANA-07` | `RN-GLB-08`, `RN-M08-02`, `RN-M08-04`, `RN-M08-05` | `CA-M08-04`, `CA-M08-06` |

## Módulo 9 — Backup (`MOD-09`)

| ID | Título | História de Usuário | Requisitos | Regras | Critérios |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `US-09.1` | Exportar backup completo em JSON | **Como** usuário, **quero** exportar todos os meus dados para um arquivo JSON local versionado, **para** proteger meu histórico sem depender de nuvem paga. | `REQ-BKP-01`, `REQ-BKP-07` | `RN-GLB-08`, `RN-M09-01`, `RN-M09-03` | `CA-M09-01` |
| `US-09.2` | Exportar dados em CSV para planilhas | **Como** usuário, **quero** exportar meu histórico de séries em CSV, **para** fazer análises externas em planilhas quando desejar. | `REQ-BKP-02`, `REQ-BKP-07` | `RN-M09-02` | `CA-M09-02` |
| `US-09.3` | Importar backup JSON com validação | **Como** usuário, **quero** importar um arquivo JSON de backup com validação rigorosa antes de gravar, **para** restaurar meus dados com segurança e rejeitar arquivos corrompidos. | `REQ-BKP-03`, `REQ-BKP-04`, `REQ-BKP-06`, `REQ-BKP-07` | `RN-M09-03`, `RN-M09-05` | `CA-M09-03`, `CA-M09-05` |
| `US-09.4` | Evitar duplicações na importação | **Como** usuário, **quero** que o app evite duplicar dados ao reimportar um backup e ofereça mesclagem segura, **para** preservar a integridade do meu histórico. | `REQ-BKP-05`, `REQ-BKP-06` | `RN-M09-04`, `RN-M09-06` | `CA-M09-04`, `CA-M09-06`, `CA-M09-07` |
