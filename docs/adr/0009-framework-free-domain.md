# 0009. Framework-free domain layer

- Status: Accepted
- Date: 2026-12-10

## Context

Game rules (type effectiveness across generations, stat formulas, legality, Showdown format,
coverage analysis) are the heart of the product and the easiest place to introduce subtle bugs.

## Decision

All game logic lives in `src/domain` as pure TypeScript functions that take explicit context
(`GameContext`) and return plain data. ESLint forbids importing React, UI or feature code from
the domain. Features import only the `@/domain` barrel.

## Consequences

- The rules are unit- and property-tested in Node without a DOM, quickly and exhaustively.
- UI components stay thin and declarative.
- The domain could be reused (CLI, worker, server) without changes.
