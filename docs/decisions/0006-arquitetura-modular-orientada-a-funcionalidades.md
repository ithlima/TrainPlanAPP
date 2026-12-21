# ADR-0006: Arquitetura Modular Orientada a Funcionalidades

- **Status:** Aceito (refina o ADR-0003)
- **Data:** 2026-12-21

## Contexto

Com a especificação completa dos 9 módulos na Missão 002, organizar todo o código apenas em pastas horizontais genéricas (`src/ui/`, `src/services/`, `src/domain/`, `src/persistence/`) aumentaria o risco de acoplamento cruzado e dificultaria a manutenção independente de cada domínio (Exercícios, Modelos, Sessões, Calendário, Análise e Backup).

## Decisão

Evoluir a organização física mantendo **100% das fronteiras rígidas do ADR-0003**, combinando fatias verticais por funcionalidade (`src/features/<feature>/`) com **7 áreas de responsabilidade claramente separadas**:

1. **Presentation** (`app/` + `src/features/<feature>/presentation/`)
2. **Domain** (`src/features/<feature>/domain/` + `src/shared/domain/`)
3. **Application Services** (`src/features/<feature>/application/`)
4. **Repositories** (`src/features/<feature>/infrastructure/repositories/`)
5. **Database** (`src/database/` — único autorizado a importar `expo-sqlite`)
6. **Shared Components** (`src/shared/components/`)
7. **Utilities** (`src/shared/utils/`)

A ligação entre implementações concretas e contratos é centralizada no Composition Root (`src/bootstrap/`).

## Consequências

- **Positivas:** alta coesão por funcionalidade, fronteiras verificáveis por ESLint (zero SQL em componentes visuais), facilidade para testes isolados com fakes/SQLite em memória e evolução modular.
- **Compromissos:** exige criação consciente do Composition Root e respeito rigoroso à matriz de dependências definida em [ARCHITECTURE.md](../ARCHITECTURE.md).
