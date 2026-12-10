# Architecture

Sixfold is a static single-page application. All reference data is produced ahead of time by an
ETL and served as immutable JSON; all game rules live in a framework-free domain layer; React
features compose the two.

```mermaid
flowchart LR
  subgraph Build time
    CSV[(PokeAPI CSVs<br/>pinned SHA)] --> ETL[scripts/etl<br/>fetch → parse → transform → validate → emit]
    ETL --> DATA[(public/data<br/>manifest + hashed JSON + per-game shards)]
  end

  subgraph Browser
    DATA -->|fetch| Q[TanStack Query<br/>src/data]
    Q --> CTX[GameContext<br/>src/domain/context]
    STORE[(Zustand teams<br/>localStorage)] --> F
    URL[(URL search params)] --> F
    CTX --> D[Domain rules<br/>src/domain]
    D --> F[Features<br/>src/features]
    UI[Design system<br/>src/ui] --> F
    F --> R[Routes<br/>src/routes]
  end
```

## Layers and dependency rules

| Layer          | Path            | May depend on                     | Enforced by            |
| -------------- | --------------- | --------------------------------- | ---------------------- |
| Data contract  | `src/data/schema.ts` | `zod` only                   | review (used by ETL)   |
| Domain         | `src/domain`    | data contract, `src/lib`          | `no-restricted-imports` |
| Data access    | `src/data`      | contract, domain                  | `no-restricted-imports` |
| Design system  | `src/ui`        | `src/lib`, data contract (types)  | `no-restricted-imports` |
| Features       | `src/features`  | everything above                  | —                      |
| Routes         | `src/routes`    | features, app                     | —                      |

## Data flow

1. `manifest.json` is fetched (never cached long-term); it names content-hashed files.
2. Global files (games, Pokémon index, type chart) load on first navigation; moves, abilities
   and items load when the editor or analysis needs them; a game shard loads when a team for
   that game opens.
3. `createDataset` and `createGameContext` build lookup maps once; every domain function
   receives the context explicitly.

## State

See [ADR 0002](adr/0002-tanstack-router-url-state.md). Teams are persisted with a versioned
schema and migrations; corrupted storage is quarantined and the user is notified rather than the
app crashing.

## Quality gates

- TypeScript strict (+ `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`).
- ESLint `strictTypeChecked`, React Hooks, JSX a11y, TanStack plugins, layer boundaries.
- Vitest: domain and ETL in Node; components in jsdom with Testing Library; property tests with
  fast-check.
- Playwright end-to-end with axe accessibility scans.
- Bundle budget with size-limit; CI on every push.
