# Sixfold

A game-aware Pokémon team builder. Pick a game, draft six from what is actually in it, tune every
member with that game's mechanics, see exactly where the team is weak, and export a team card
worth sharing.

![Team card](docs/screenshots/card.png)

## Features

- **Every main-series game, plus National Dex.** Covers 26 games, from Red & Blue to Legends: Z-A
  and Pokémon Champions. Each game shows only its own Pokémon: regional dexes and DLC dexes can be
  toggled on and off, and Pokémon that can only be transferred in are flagged.
- **Rules from the right generation.** Typings change over time (Clefairy is Normal type before
  Gen 6), and so do the type chart (Gen 1's Ghost/Psychic bug), move stats, stat formulas
  (Gen 1/2 DVs and stat experience) and which mechanics exist (abilities, natures, held items,
  Mega Evolution, Z-Moves, Dynamax, Tera).
- **Pokédex browser.** A virtualized grid of 1,300+ entries with search, filters (type, generation,
  legendary/mythical, evolution stage, base stat total, "learns move") and sorting. All of it is
  stored in the URL.
- **Member editor.**
  - Picks the right ability and item for the game.
  - Natures are chosen from a 5×5 grid.
  - Moves are limited to what the Pokémon can learn in that game, including moves inherited from
    pre-evolutions.
  - Tracks the EV/IV budget, and offers Tera Types and battle forms (Mega, Gigantamax, Primal)
    where the game has them.
- **Analysis.**
  - A weakness heatmap that accounts for abilities (Levitate, Flash Fire, Thick Fat, Wonder
    Guard…).
  - Offensive coverage, a team stat profile and speed tiers.
  - Suggestions that explain why each Pokémon would fill a gap.
- **Team card.** A 1200×630 card you can download as a PNG, plus Pokémon Showdown import/export
  and compressed share links (`/share?t=v1.…`) that need no backend.
- **Keyboard-first.** Press Ctrl+K for the command palette. The grid and dock work fully from the
  keyboard, and undo/redo is available everywhere.

## Screenshots

| Build                                   | Member editor                             |
| --------------------------------------- | ----------------------------------------- |
| ![Pokédex and team dock](docs/screenshots/build.png) | ![Member editor](docs/screenshots/editor.png) |

| Analysis                                       | Home                                 |
| ---------------------------------------------- | ------------------------------------ |
| ![Team analysis](docs/screenshots/analysis.png) | ![Saved teams](docs/screenshots/home.png) |

## Quick start

```bash
nvm use        # Node 26
npm ci
npm run dev    # http://localhost:5173
```

| Script                          | Purpose                                                       |
| ------------------------------- | ------------------------------------------------------------- |
| `npm run dev`                   | Vite dev server                                                |
| `npm run build`                 | Generate routes, type-check, production build                 |
| `npm run preview`               | Serve the production build on :4173                           |
| `npm run lint`                  | ESLint (type-aware, a11y, layer boundaries) + Prettier check  |
| `npm run typecheck`             | `tsc -b` across app and tooling projects                      |
| `npm test` / `test:coverage`    | Vitest (domain + ETL in Node, components in jsdom)            |
| `npm run e2e`                   | Playwright end-to-end tests with axe accessibility scans      |
| `npm run size`                  | Bundle budget check                                            |
| `npm run data:build`            | Regenerate `public/data` from the pinned PokeAPI snapshot     |
| `npm run data:validate`         | Validate committed data offline                               |

## Architecture

```mermaid
flowchart LR
  CSV[(PokeAPI CSVs @ pinned SHA)] --> ETL[scripts/etl] --> DATA[(public/data)]
  DATA --> Q[TanStack Query] --> CTX[GameContext]
  CTX --> D[src/domain — pure rules] --> F[src/features]
  UI[src/ui — design system] --> F --> R[src/routes]
  S[(Zustand teams + localStorage)] --> F
  URL[(URL search params)] --> F
```

- **Static SPA.** Built with Vite 8, React 19 and TypeScript in strict mode. There is no server:
  all data is generated ahead of time.
- **Build-time ETL.** `scripts/etl` turns PokeAPI's canonical CSV dataset, at a pinned commit, into
  compact JSON files named by content hash, plus one file per game. Each file is validated against
  the Zod contract in `src/data/schema.ts`. Builds are deterministic and the output is committed.
- **Pure domain layer.** `src/domain` holds all the game rules as pure TypeScript. Lint rules stop
  it from importing React, and it is covered by unit tests and fast-check property tests.
- **State.**
  - URL search params (TanStack Router with Zod schemas) for anything on screen.
  - A persisted Zustand store with versioned migrations and undo history for teams.
  - TanStack Query for reference data.

More detail in [docs/architecture.md](docs/architecture.md),
[docs/data-pipeline.md](docs/data-pipeline.md), the
[architecture decision records](docs/adr/README.md) and
[known limitations](docs/known-limitations.md).

## Quality gates

- TypeScript `strict` with `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`.
- ESLint `strictTypeChecked`, React Hooks, jsx-a11y and the TanStack plugins, plus import rules
  that keep the layers separate.
- Vitest unit, component and property tests. Playwright end-to-end tests with axe accessibility
  scans.
- Bundle budgets enforced with `size-limit`. GitHub Actions CI runs on pushes to `main`
  and on pull requests.
- Conventional Commits, enforced by commitlint and Husky with lint-staged.

## Security

See [SECURITY.md](SECURITY.md) to report a vulnerability. The Content-Security-Policy, deployment
headers and the latest audit are in [docs/security/](docs/security/).

## License

The Sixfold source code is released under the [MIT License](LICENSE). Pokémon data, names and
images are not covered by it: see Credits.

## Credits

Data from [PokéAPI](https://pokeapi.co/) (BSD-3-Clause). Sprites are loaded from the
[PokeAPI sprites repository](https://github.com/PokeAPI/sprites); the images are © The Pokémon
Company.

Sixfold is a fan project. It is not affiliated with or endorsed by Nintendo, Game Freak, Creatures
or The Pokémon Company. Pokémon and Pokémon character names are trademarks of Nintendo.
