# PROJECT_STATUS — AcadMarjor

> **Última atualização:** 2026-12-21
> **Missão concluída:** Missão 001 (Fundação Arquitetural, Contexto Persistente, SDD e Harness)
> **Estado atual:** Pronto — **aguardando a Missão 002**

---

## Resumo Executivo

A fundação documental, arquitetural e de governança do **AcadMarjor** foi concluída com sucesso em um repositório limpo e versionado com Git. Todos os documentos persistentes, ADRs, regras sempre ativas e skills operacionais foram criados em conformidade com a regra absoluta de **Custo Zero**, operação **100% offline-first** e **Expo SDK 58 estável** (verificado oficialmente em 21/12/2026).

---

## Entregáveis da Missão 001

| Entregável | Arquivo | Status |
| :--- | :--- | :--- |
| Contrato para agentes | [AGENTS.md](./AGENTS.md) | Concluído |
| Apresentação do projeto | [README.md](./README.md) | Concluído |
| Histórico de mudanças | [CHANGELOG.md](./CHANGELOG.md) | Concluído |
| Painel de status | [PROJECT_STATUS.md](./PROJECT_STATUS.md) | Concluído |
| Contexto funcional e técnico | [docs/APP_CONTEXT.md](./docs/APP_CONTEXT.md) | Concluído |
| Especificação mestre de produto | [docs/PRODUCT_SPEC.md](./docs/PRODUCT_SPEC.md) | Concluído |
| Estrutura de specs SDD | [docs/specs/README.md](./docs/specs/README.md) | Concluído |
| Índice de ADRs + ADRs 0001–0005 | [docs/decisions/README.md](./docs/decisions/README.md) | Concluído |
| Regras dos agentes (4 arquivos) | [.agents/rules/](./.agents/rules/) | Concluído |
| Skill SDD | [.agents/skills/sdd/SKILL.md](./.agents/skills/sdd/SKILL.md) | Concluído |
| Skill Harness | [.agents/skills/harness/SKILL.md](./.agents/skills/harness/SKILL.md) | Concluído |
| Skill Expo Mobile | [.agents/skills/expo-mobile/SKILL.md](./.agents/skills/expo-mobile/SKILL.md) | Concluído |
| Controle de versão | `.gitignore` + repositório Git (`main`) | Concluído |

---

## Decisões Técnicas Ativas

- **ADR-0001:** Custo Zero e Operação 100% Offline-First.
- **ADR-0002:** React Native (`0.88`), TypeScript `strict`, Expo SDK 58 estável (`expo@^58.0.0`, React `19.3.0`, Node `>=22.13.x`), Expo Router, `expo-sqlite`, `react-native-svg`, Jest e React Native Testing Library.
- **ADR-0003:** Arquitetura em 4 camadas (`UI` → `Serviços` → `Domínio` ← `Persistência`) com acesso ao SQLite exclusivo por Repositórios.
- **ADR-0004:** Imutabilidade do Histórico, isolamento via snapshot (edições de modelos não alteram sessões antigas), separação estrita planejado vs. executado e atualização atômica da Referência Mais Recente apenas no Check-in.
- **ADR-0005:** Governança obrigatória via SDD, Harness Engineering (6 portões) e execução incremental por missões.

---

## Conformidade com Restrições da Missão 001

- [x] Estado do repositório verificado previamente (estava vazio; nenhum arquivo destruído).
- [x] Nenhuma tela desenvolvida.
- [x] Nenhum banco de dados implementado.
- [x] Nenhuma funcionalidade implementada ou antecipada.
- [x] Nenhum `package.json` ou código React Native/TypeScript criado nesta missão.

---

## Próximo Passo

Aguardando instruções da **Missão 002** (ex.: scaffold técnico do Expo SDK 58, configuração do Harness automatizado e/ou primeiras especificações SDD em `docs/specs/`).
