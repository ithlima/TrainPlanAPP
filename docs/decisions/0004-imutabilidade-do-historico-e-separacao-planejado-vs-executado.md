# ADR-0004: Imutabilidade do Histórico e Separação Planejado vs. Executado

- **Status:** Aceito
- **Data:** 2026-12-21

## Contexto

O valor central de um diário de musculação é a confiabilidade histórica da evolução física do usuário. Problemas clássicos nesse domínio ocorrem quando:

- editar uma ficha (Modelo) altera retroativamente treinos antigos;
- resultados planejados são gravados como se tivessem sido executados;
- novas sessões sobrescrevem dados anteriores;
- rascunhos não concluídos poluem referências de carga futura.

## Decisão

Adotar quatro invariantes estruturais na modelagem de dados e nos serviços:

1. **Imutabilidade do Histórico:** nenhuma sessão concluída (com Check-in) pode ser sobrescrita por novas sessões ou alterações de modelo.
2. **Isolamento via Snapshot:** uma sessão armazena seus próprios registros congelados dos exercícios (incluindo identificador de origem e nome/ordem no momento da execução) e de cada série executada. Alterações ou exclusões futuras de um Modelo de Treino nunca modificam sessões antigas.
3. **Separação Estrita Planejado vs. Executado:** metas configuradas no Modelo de Treino e valores sugeridos pela **Referência Mais Recente** pertencem ao conceito _planejado/sugerido_. Histórico, calendário de atividades concluídas, gráficos e análises consomem exclusivamente registros _executados_ em sessões com Check-in.
4. **Atualização Atômica da Referência Mais Recente:** a atualização automática das referências de um modelo ocorre **somente** dentro da transação atômica do Check-in de uma sessão vinculada a esse modelo.

## Consequências

- **Positivas:** auditoria histórica 100% confiável, evolução fiel em gráficos/PRs e liberdade total para o usuário alterar fichas e cargas durante cada execução sem medo de corromper o passado.
- **Compromissos:** exige armazenamento explícito de snapshots por sessão e maior rigor em transações SQLite e testes de integridade de dados no Harness.
