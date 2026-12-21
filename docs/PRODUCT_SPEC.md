# PRODUCT_SPEC — Especificação Mestre de Produto

> **Projeto:** AcadMarjor
> **Tipo:** Diário pessoal multiplataforma de musculação (offline-first, custo zero)
> **Status:** Fundação definida na Missão 001 (nenhuma funcionalidade implementada ainda)

---

## 1. Visão do Produto

Permitir que o usuário **organize, registre, conclua (check-in) e analise** sua evolução na musculação de forma totalmente pessoal, detalhada, confiável e offline, unindo:

- A clareza visual de **calendário, atividades e check-ins** inspirada no GymRats.
- O rigor técnico de um **diário de séries, repetições e cargas** com histórico imutável e análise de desempenho.

### Escopo Positivo

- Gestão manual de exercícios e modelos de treino.
- Execução flexível de treinos (a partir de modelo ou do zero).
- Pré-preenchimento inteligente local pela **Referência Mais Recente** do modelo.
- Registro detalhado de séries executadas e check-ins no calendário.
- Gráficos e análises determinísticas de evolução 100% locais.
- Exportação e importação de backup local.

### Anti-Escopo Explícito (Fora do Produto)

- **NÃO** gerar fichas/treinos automaticamente.
- **NÃO** usar APIs comerciais, serviços de IA pagos ou nuvem obrigatória.
- **NÃO** exigir cadastro/login online para usar o aplicativo.
- **NÃO** introduzir assinaturas, paywalls ou cobrança por utilização.

---

## 2. Requisitos Funcionais Obrigatórios (`RF`)

Todos os requisitos abaixo são **obrigatórios** no horizonte do produto e serão detalhados em especificações SDD individuais (`docs/specs/<NNN>-<slug>.md`) antes de sua implementação.

### Domínio 1 — Exercícios

| ID      | Requisito        | Descrição                                                                               | Critério Macro de Aceitação                                                                                         |
| :------ | :--------------- | :-------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------ |
| `RF-01` | Criar exercícios | Permitir que o usuário cadastre exercícios individuais com nome e metadados essenciais. | Exercício salvo localmente no SQLite, validado contra nome vazio e disponível imediatamente para modelos e sessões. |

### Domínio 2 — Modelos de Treino

| ID      | Requisito                             | Descrição                                                                                                                                    | Critério Macro de Aceitação                                                                                         |
| :------ | :------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------ |
| `RF-02` | Criar modelos de treino               | Permitir criar fichas reutilizáveis com título e lista de exercícios.                                                                        | Modelo salvo localmente como definição planejada, independente do histórico.                                        |
| `RF-03` | Montar treinos por formulário         | Disponibilizar formulário estruturado para criação e edição de modelos de treino.                                                            | Usuário consegue preencher título, selecionar exercícios e configurar parâmetros sem código nem geração automática. |
| `RF-04` | Adicionar quantos exercícios desejar  | Não impor limite fixo artificial ao número de exercícios de um modelo.                                                                       | Usuário pode adicionar 1, 10 ou dezenas de exercícios mantendo ordenação e integridade na persistência.             |
| `RF-05` | Configurar séries individualmente     | Permitir definir, para cada exercício do modelo, a quantidade de séries e cada série separadamente.                                          | Cada série possui identidade e posição próprias dentro do exercício no modelo.                                      |
| `RF-06` | Configurar repetições individualmente | Permitir definir a meta de repetições de forma individual para **cada série** (ex.: série 1 = 12 reps, série 2 = 10 reps, série 3 = 8 reps). | Séries do mesmo exercício podem ter alvos de repetições distintos sem sobrescrever umas às outras.                  |
| `RF-07` | Configurar cargas individualmente     | Permitir definir a carga planejada de forma individual para **cada série** (ex.: série 1 = 20 kg, série 2 = 25 kg, série 3 = 30 kg).         | Séries do mesmo exercício podem ter cargas distintas, preservadas com precisão numérica adequada.                   |
| `RF-08` | Salvar modelos                        | Persistir modelos completos localmente no SQLite de forma transacional.                                                                      | Fechar e reabrir o aplicativo mantém todos os modelos, exercícios e séries intactos.                                |
| `RF-09` | Reutilizar modelos                    | Permitir iniciar novas sessões repetidamente a partir de um mesmo modelo salvo.                                                              | Reutilizar um modelo não sobrescreve sessões anteriores nem altera a definição planejada do modelo.                 |

### Domínio 3 — Execução de Sessão e Check-in

| ID      | Requisito                                            | Descrição                                                                                                                                          | Critério Macro de Aceitação                                                                                                                                                                  |
| :------ | :--------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `RF-10` | Registrar treinos do zero                            | Permitir iniciar e concluir uma sessão avulsa sem depender de um modelo prévio.                                                                    | Sessão sem modelo é salva no histórico e aparece no calendário normalmente após o check-in.                                                                                                  |
| `RF-11` | Alterar cargas e repetições durante cada execução    | Permitir modificar livremente carga e repetições executadas em cada série durante uma sessão em andamento.                                         | Valores alterados ficam registrados como resultado **executado** da sessão, sem alterar o modelo base nem sessões antigas.                                                                   |
| `RF-12` | Concluir sessões (Check-in)                          | Permitir finalizar formalmente uma sessão de treino registrando data e resumo de conclusão.                                                        | Check-in é executado atomicamente: congela o histórico da sessão e marca o dia no calendário.                                                                                                |
| `RF-13` | Atualizar automaticamente as referências dos modelos | Ao concluir uma sessão baseada em um modelo, atualizar a **Referência Mais Recente** das séries desse modelo com os últimos resultados executados. | Na próxima vez que o modelo for aberto para nova sessão, as séries são pré-preenchidas com os valores da Referência Mais Recente, mantendo distinção entre planejado/referência e executado. |

### Domínio 4 — Histórico

| ID      | Requisito             | Descrição                                                                                                         | Critério Macro de Aceitação                                                                            |
| :------ | :-------------------- | :---------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------- |
| `RF-14` | Consultar o histórico | Permitir navegar pelas sessões concluídas, inspecionar exercícios e comparar séries executadas ao longo do tempo. | Sessões antigas permanecem íntegras mesmo após edição ou exclusão de modelos e exercícios do catálogo. |

### Domínio 5 — Gráficos e Análises

| ID      | Requisito                      | Descrição                                                                                                                                            | Critério Macro de Aceitação                                                                                                 |
| :------ | :----------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------- |
| `RF-15` | Visualizar gráficos            | Exibir gráficos vetoriais locais (`react-native-svg`) de evolução de exercícios (carga, repetições, volume e frequência).                            | Gráficos renderizam offline em iOS/Android usando apenas dados **executados** do histórico concluído.                       |
| `RF-16` | Receber análises de desempenho | Apresentar análises determinísticas locais sobre evolução (ex.: recordes pessoais, variação de carga/volume entre sessões, consistência/frequência). | Análises são calculadas em funções puras no domínio, sem internet e sem APIs pagas, sempre auditáveis por testes unitários. |

### Domínio 6 — Calendário

| ID      | Requisito                          | Descrição                                                                                                                                   | Critério Macro de Aceitação                                                                                                                 |
| :------ | :--------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------ |
| `RF-17` | Organizar os modelos no calendário | Permitir associar modelos de treino a dias/agendamentos no calendário e acompanhar check-ins realizados (experiência inspirada no GymRats). | Usuário visualiza facilmente o que planejou no calendário e quais dias tiveram check-in concluído, sem confundir planejamento com execução. |

### Domínio 7 — Backup e Portabilidade

| ID      | Requisito                   | Descrição                                                                                                                        | Critério Macro de Aceitação                                                                                                                                                        |
| :------ | :-------------------------- | :------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `RF-18` | Exportar e importar backups | Permitir exportar todos os dados do aplicativo para arquivo local estruturado e restaurar/importar com validação de integridade. | Ciclo completo export -> import preserva exercícios, modelos, referências, calendário, sessões e histórico imutável; backups inválidos são rejeitados sem corromper o banco atual. |

---

## 3. Regras de Negócio Transversais (`RN`)

- **RN-01 (Imutabilidade do Histórico)**: sessões com Check-in concluído nunca podem ser sobrescritas ou reescritas silenciosamente por novas sessões ou alterações de modelo.
- **RN-02 (Blindagem de Sessões Antigas)**: editar título, lista de exercícios, séries, repetições ou cargas de um modelo **nunca** pode alterar sessões já concluídas (ou já iniciadas em snapshot separado).
- **RN-03 (Separação Planejado vs. Executado)**: valores configurados em um modelo (`planejado`) ou pré-preenchidos da `Referência Mais Recente` nunca são contabilizados em histórico, gráficos ou análises de desempenho até que a sessão seja efetivamente executada e concluída via Check-in.
- **RN-04 (Atualização da Referência apenas no Check-in)**: a `Referência Mais Recente` de um modelo só é atualizada quando uma sessão vinculada a ele conclui o Check-in com sucesso.
- **RN-05 (Individualidade da Série)**: cada série é uma unidade própria de registro; alterar carga ou repetições de uma série nunca propaga alteração não solicitada para outras séries.
- **RN-06 (Atomicidade)**: operações compostas — especialmente Check-in (sessão + snapshot + histórico + atualização da Referência Mais Recente) e importação de backup — devem rodar em transação SQLite única (ou tudo confirma, ou tudo reverte).
- **RN-07 (Sem Geração Automática)**: o aplicativo nunca cria fichas ou prescreve cargas/exercícios automaticamente; pré-preenchimento utiliza unicamente dados previamente definidos ou executados pelo próprio usuário.

---

## 4. Requisitos Não-Funcionais (`RNF`)

| ID       | Categoria               | Requisito                                                                                              | Verificação                                                              |
| :------- | :---------------------- | :----------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------- |
| `RNF-01` | Custo                   | Zero custos adicionais: nenhuma dependência paga, API comercial ou nuvem obrigatória.                  | Revisão de dependências, ADRs e ausência de chaves/endpoints comerciais. |
| `RNF-02` | Disponibilidade         | Operação principal 100% offline no dispositivo.                                                        | Testes sem conectividade de rede; persistência integral no SQLite local. |
| `RNF-03` | Integridade             | Integridade referencial (`PRAGMA foreign_keys = ON`), migrações versionadas e imutabilidade histórica. | Suíte automatizada de testes de integridade no Harness.                  |
| `RNF-04` | Qualidade / Arquitetura | TypeScript `strict`, zero `any`, separação UI / Domínio / Serviços / Persistência.                     | Portões de Lint, TypeScript (`tsc --noEmit`) e testes automatizados.     |
| `RNF-05` | Compatibilidade Mobile  | Funcionamento consistente em iOS e Android sobre Expo SDK 58 estável e motor Hermes.                   | Verificação de compatibilidade Expo (`expo-doctor`) e testes RNTL.       |
| `RNF-06` | Privacidade e Controle  | Dados residem exclusivamente no aparelho do usuário, salvo exportação manual de backup.                | Ausência de telemetria externa ou sincronização automática em nuvem.     |

---

## 5. Governança SDD por Funcionalidade

Toda funcionalidade listada em `RF-01` a `RF-18` (e futuras extensões aprovadas) deve possuir uma especificação em `docs/specs/<NNN>-<slug>.md` contendo obrigatoriamente:

1. **Especificação** (objetivo, escopo, fora de escopo e contratos entre camadas).
2. **Requisitos** (rastreabilidade com `RF-*` e `RNF-*`).
3. **Regras de Negócio** (incluindo invariantes de dados e casos de borda).
4. **Critérios de Aceitação** (cenários objetivos Dado / Quando / Então).
5. **Testes** (plano de testes unitários, integração/integridade e UI exigidos antes do aceite).

Consulte `.agents/skills/sdd/SKILL.md` para o procedimento completo e o template oficial.
