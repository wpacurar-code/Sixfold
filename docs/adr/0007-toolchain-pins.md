# 0007. Pin TypeScript 6.0 and ESLint 9

- Status: Accepted
- Date: 2026-12-10

## Context

At project start the latest releases were TypeScript 7.0 (native port) and ESLint 10.
`typescript-eslint` supports `typescript <6.1.0`, and `eslint-plugin-jsx-a11y` supports ESLint up
to 9. Type-aware linting and accessibility linting are both non-negotiable for this project.

## Decision

Pin `typescript@~6.0.3` and `eslint@^9.39`. Never use `--legacy-peer-deps`.

## Consequences

- Full type-aware linting (`strictTypeChecked`) and JSX accessibility rules.
- Revisit when typescript-eslint and jsx-a11y publish compatible ranges; the upgrade should be a
  config-free version bump.
