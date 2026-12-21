---
trigger: always_on
description: Restrição absoluta de custo zero e operação principal 100% offline no AcadMarjor.
---

# Regra 01 — Custo Zero e Operação 100% Offline

1. **Zero custos adicionais:** é proibido introduzir serviços pagos, APIs comerciais, SDKs tarifados, assinaturas, paywalls, provedores de IA pagos ou infraestrutura obrigatória em nuvem (BaaS, servidores dedicados, bancos remotos).
2. **Offline-first obrigatório:** todas as funcionalidades principais (exercícios, modelos, sessões, check-ins, histórico, calendário, gráficos, análises e backup local) devem funcionar integralmente sem conexão com a internet.
3. **Análises locais e determinísticas:** métricas de evolução, recordes pessoais (PRs), volume e consistência devem ser calculadas em funções puras locais — nunca via serviços externos.
4. **Backup sem nuvem:** exportação e importação ocorrem por arquivos locais sob controle do usuário.
5. **Bloqueio de segurança:** caso qualquer proposta exija chave de API paga, conta de nuvem ou cobrança por uso, pare e informe o conflito com o `ADR-0001` antes de prosseguir.
