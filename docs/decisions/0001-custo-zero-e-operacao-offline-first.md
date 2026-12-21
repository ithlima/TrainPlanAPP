# ADR-0001: Custo Zero e Operação 100% Offline-First

- **Status:** Aceito
- **Data:** 2026-12-21

## Contexto

O projeto AcadMarjor é um diário pessoal de musculação com uma **regra absoluta de não gerar custos adicionais**. Serviços em nuvem, BaaS pagos, APIs comerciais, provedores de IA por uso, assinaturas ou dependências que exijam conectividade constante contrariam diretamente o propósito do produto e criam risco financeiro e de indisponibilidade.

## Decisão

1. O aplicativo será arquitetado como **100% offline-first**: todos os dados primários (exercícios, modelos, referências, sessões, histórico, calendário e análises) residem localmente no dispositivo do usuário via SQLite.
2. É **proibido** introduzir serviços pagos, APIs comerciais, assinaturas, cobrança por utilização ou infraestrutura obrigatória em nuvem.
3. Funcionalidades analíticas (gráficos, PRs, progressão de volume/carga, consistência) serão **determinísticas e executadas localmente**, sem IA paga nem chamadas de rede.
4. A portabilidade e proteção contra perda de dados serão atendidas por **exportação e importação de backups locais** em arquivo estruturado sob controle do usuário.

## Consequências

- **Positivas:** custo operacional zero, funcionamento garantido em academias sem sinal, privacidade total dos dados no dispositivo e ausência de acoplamento a fornecedores externos.
- **Compromissos:** não haverá sincronização automática multi-dispositivo em nuvem no núcleo do produto; a segurança entre aparelhos depende de backups exportados manualmente pelo usuário.
