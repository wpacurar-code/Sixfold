# Contributing

## Setup

```bash
nvm use            # Node 26 (see .nvmrc)
npm ci
npm run dev        # http://localhost:5173
```

## Workflow

- Branch from `main`; keep pull requests focused.
- Commits follow [Conventional Commits](https://www.conventionalcommits.org/) (`feat(editor): …`,
  `fix(domain): …`). A commit-msg hook runs commitlint; a pre-commit hook runs ESLint and Prettier
  on staged files.
- Before pushing: `npm run lint && npm run typecheck && npm test`.

## Where things go

| You are changing…               | Put it in…                               |
| ------------------------------- | ---------------------------------------- |
| A game rule or calculation      | `src/domain` (+ unit tests, no React)    |
| The shape of generated data     | `src/data/schema.ts`, then `scripts/etl` |
| A reusable visual component     | `src/ui` (+ the `/dev/ui` gallery)       |
| A user-facing workflow          | `src/features/<feature>`                 |
| A page or URL parameter         | `src/routes`                             |

Significant decisions get an ADR in `docs/adr`.

## Data

```bash
npm run data:build     # download pinned CSVs (cached in .cache/) and regenerate public/data
npm run data:validate  # validate committed data offline
```

To update upstream data, bump the SHA in `scripts/etl/source.lock.json`, rebuild, review the
diff and commit it with `chore(data): …`.

## Tests

```bash
npm test                 # unit + component
npm run test:coverage
npm run e2e              # Playwright (builds and serves the production bundle)
```
