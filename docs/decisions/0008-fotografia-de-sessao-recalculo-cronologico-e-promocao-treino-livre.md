# ADR-0008: Fotografia de Sessão, Recálculo Cronológico e Promoção de Treino Livre

- **Status:** Aceito (refina o ADR-0004)
- **Data:** 2026-12-21

## Contexto

Três cenários reais exigem determinismo absoluto:

1. Um check-in retroativo ou uma retificação de sessão antiga poderia corromper a `Referência Mais Recente` caso a lógica apenas sobrescrevesse com "a última sessão editada".
2. Sessões interrompidas (`INTERRUPTED`) ou em andamento (`IN_PROGRESS`) não podem substituir resultados concluídos.
3. Usuários que registram um treino livre (`FREE`) desejam às vezes transformá-lo em modelo reutilizável sem alterar o registro histórico original.

## Decisão

1. **Fotografia completa por sessão:** `WorkoutSession` grava `source_template_id`, `source_template_version` e `workout_title_snapshot`; `SessionExercise` grava nome/metadados fotografados e ID do exercício original; `SessionSet` separa `planned_*` (com `planned_source`) de `executed_*` e `completion_status`.
2. **Algoritmo determinístico único (`TX-06`):** a `TemplateSetLatestReference` é sempre derivada da sessão `COMPLETED` não deletada cronologicamente mais recente segundo a ordem total estrita `session_date DESC, completed_at DESC, started_at DESC, updated_at DESC, id DESC`. Ao editar ou excluir logicamente uma sessão antiga, o sistema recalcula as referências da união dos `source_template_set_id` afetados.
3. **Promoção de treino livre (`TX-08`):** salvar uma sessão `FREE` como modelo cria um **novo** `WorkoutTemplate` (`created_from_session_id`), copiando exercícios e resultados executados como `initial_load`/`initial_reps`, mantendo a sessão livre original 100% intocada.

## Consequências

- **Positivas:** determinismo total em edições retroativas, imunidade contra sessões interrompidas, auditabilidade e fluxo seguro de criação de fichas a partir de treinos livres.
- **Compromissos:** requer índices compostos específicos no SQLite para manter o recálculo cronológico rápido mesmo com histórico longo.
