# 0004. One data shard per game

- Status: Accepted
- Date: 2026-12-10

## Context

Learnsets dominate data volume (the upstream table is ~11 MB). A user works within one game at a
time; shipping every learnset for every game would waste bandwidth.

## Decision

Global, game-independent data (Pokémon index, moves, abilities, items, type chart) is shipped
once. Each selectable game gets a shard (`vg/<game>.<hash>.json`) with its pool, regional dex
numbers and learnsets. DLC version groups fold into their base game as dex toggles, because
upstream stores DLC learnsets under the base version group.

## Consequences

- Switching games fetches one shard (tens to a few hundred KB gzipped).
- The pool model (`dex` map per entry, empty for transfer-only Pokémon) supports regional dex
  toggles and a "transfer only" filter without extra files.
