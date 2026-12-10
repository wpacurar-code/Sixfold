# 0003. Build-time ETL with committed, content-hashed data

- Status: Accepted
- Date: 2026-12-10

## Context

The authoritative open dataset is PokeAPI. Its REST API would require thousands of requests per
session and is subject to fair-use limits; its GraphQL beta was unavailable during development.
PokeAPI also publishes its canonical database as CSV files.

## Decision

A TypeScript ETL (`scripts/etl`) downloads the CSVs at a pinned upstream commit SHA, transforms
them into compact JSON, validates every file against the Zod contract in `src/data/schema.ts`,
and writes content-hashed files plus a `manifest.json` into `public/data`. The generated files
are committed.

## Consequences

- Builds and tests are offline and reproducible; a fresh clone needs no network.
- Data changes are reviewable diffs and can be bisected.
- `npm run data:verify` (CI, non-blocking) rebuilds from the pinned SHA and fails on drift.
- Hashed filenames are immutable and cache forever; only the manifest is revalidated.
- Upgrading data means bumping the SHA in `scripts/etl/source.lock.json` and rerunning the ETL.
