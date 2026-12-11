# Data pipeline

Sixfold ships no database and calls no API at runtime. A build-time ETL (`scripts/etl`) turns
PokeAPI's canonical CSV dump into compact, content-hashed JSON in `public/data/`, which is
committed and fetched by the app (see [ADR 0003](adr/0003-committed-generated-data.md) and
[ADR 0004](adr/0004-per-game-shards.md)). Every emitted file conforms to the Zod contract in
[`src/data/schema.ts`](../src/data/schema.ts).

| Command                 | What it does                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------- |
| `npm run data:build`    | Download (cached) → parse → transform → validate → invariants → emit → report         |
| `npm run data:validate` | Offline: load `public/data` via the manifest, validate every file, run the invariants |
| `npm run data:verify`   | Rebuild from the pinned SHA and fail if `public/data` changed (drift check)           |
| `npx vitest run scripts` | Unit tests (fixture CSVs) plus snapshot tests against the committed data             |

## Pipeline

```mermaid
flowchart LR
  lock[source.lock.json<br/>repo + SHA + commit date] --> fetch
  subgraph fetch [fetch.ts]
    direction TB
    gh[(raw.githubusercontent.com<br/>PokeAPI/pokeapi@SHA<br/>data/v2/csv/*.csv)] -->|retry + backoff,<br/>6 parallel| cache[(.cache/pokeapi/SHA/)]
  end
  fetch --> parse[csv.ts + tables.ts<br/>papaparse, '' → null,<br/>Zod row schema per table]
  parse --> transform
  subgraph transform [dataset.ts → transform/*]
    direction TB
    games[games.ts] --> pokemon[pokemon.ts<br/>forms · history · battle forms]
    pokemon --> items[items.ts]
    moves[moves.ts] --> learnsets[learnsets.ts]
    games --> pools[pools.ts]
    learnsets --> pools
    items --> pools
    abilities[abilities.ts]
    chart[type-chart.ts]
    text[species-text.ts]
  end
  overrides[overrides/*<br/>hand-curated, cited] --> transform
  transform --> validate{Zod contract<br/>src/data/schema.ts}
  validate --> inv{invariants.ts}
  inv --> emit[emit.ts<br/>sha256 → name.hash8.json<br/>manifest last, stale removed]
  emit --> out[(public/data/)]
  emit --> report[report.ts<br/>console only]
  out -. offline .-> check[validate.ts<br/>data:validate]
```

Output (`public/data/`, minified JSON, ≈6.0 MB raw / ≈1.1 MB gzipped in total):

| File                           | Content                                                                 | Raw    | Gzip  |
| ------------------------------ | ----------------------------------------------------------------------- | ------ | ----- |
| `manifest.json`                | Source pin + hashed file names (the only unhashed file)                 | 2 KB   |       |
| `games.<hash>.json`            | 25 selectable games + `national`, features, dexes, accents              | 13 KB  | 3 KB  |
| `pokemon.<hash>.json`          | 1,330 Pokémon: 1,025 defaults, alternate/regional and battle-only forms | 921 KB | 91 KB |
| `moves.<hash>.json`            | 920 moves incl. change history                                          | 211 KB | 30 KB |
| `abilities.<hash>.json`        | 315 main-series abilities                                               | 46 KB  |       |
| `items.<hash>.json`            | 349 held items and berries                                              | 64 KB  |       |
| `type-chart.<hash>.json`       | 18 types, current matchups, historical overrides                        | 3 KB   |       |
| `species-text.<hash>.json`     | Genus + latest English Pokédex entry (lazy)                             | 168 KB |       |
| `vg/<game>.<hash>.json` (× 26) | Pool, dex numbers, learnsets, item ids for one game                     | 32–452 KB | 6–92 KB |

## Source pinning

`scripts/etl/source.lock.json` pins `{repo, sha, committedAt}`. The ETL downloads
`https://raw.githubusercontent.com/<repo>/<sha>/data/v2/csv/<table>.csv` for the 36 tables
declared in `tables.ts` and caches them under `.cache/pokeapi/<sha>/` (git-ignored). A pinned SHA
never changes, so a populated cache makes the build fully offline.

To upgrade the data:

1. Resolve the new SHA and commit date:
   `curl -s https://api.github.com/repos/PokeAPI/pokeapi/commits/master` (`sha`,
   `commit.committer.date`).
2. Update `source.lock.json`, run `npm run data:build`.
3. Fix anything the build rejects (new version groups need an entry in
   `overrides/game-features.ts`; contract or invariant failures abort before anything is written),
   review the report and the diff, commit.

## Determinism

Running `data:build` twice yields byte-identical files. Transforms are pure functions of the
parsed tables; every array is explicitly sorted; objects are built in schema order and serialised
from the Zod-validated output; the only date written is the pinned upstream commit date. File
names carry the first 8 hex characters of the content's SHA-256, so unchanged content keeps its
name (and its HTTP cache entry). The manifest is written last and hashed files it no longer
references are deleted.

## Parsing rules

- UTF-8, LF, header row, RFC 4180 quoting; prose and flavor text contain quoted commas, newlines
  and `\f`. The delimiter is fixed to `,`.
- An empty field is `null`; booleans are `0/1`; integers are checked with a regex before coercion.
- Each table has a Zod row schema (`tables.ts`) listing only the columns used: unknown columns are
  ignored, a missing or retyped column fails the build with the table name and line.
- English is `local_language_id = 9` (`language_id` in `pokemon_species_flavor_text`).
- Text normalisation (`text.ts`): soft hyphens at line breaks are joined (`sun­\nlight` →
  `sunlight`), all whitespace runs collapse to one space, `$effect_chance` is substituted, and link
  markup `[label]{kind:id}` becomes `label` (or the title-cased id when the label is empty).
- Slugs must be kebab-case; upstream identifiers with `--` (`breakneck-blitz--physical`,
  `normalium-z--held`) are normalised.

## Transform rules

### Games (`transform/games.ts`, `overrides/game-features.ts`)

- One selectable game per base version group, sorted by version-group `order` (not id).
- DLC version groups fold into their base game: 21/22 → Sword & Shield, 26/27 → Scarlet & Violet,
  31 → Legends: Z-A. Their dexes become toggles whose `dlc` is the DLC's display name. A dex linked
  to both the base game and a DLC (Crown Tundra, Kitakami, Hyperspace) counts as DLC.
- The Japanese originals (`red-green-japan`, `blue-japan`) are hidden.
- `national` is appended with `order = max(order) + 1`, generation 9, every mechanic enabled and a
  single `national` dex.
- Names, short names, accents and feature flags are hand-curated with sources; uncertain values
  (Legends: Z-A, Champions) are marked `// VERIFY`. A new upstream version group without curated
  metadata fails the build.
- Every `introducedOrder` in the data is the order of the **game** the introducing version group
  folds into (Teal Mask forms → Scarlet & Violet), so `introducedOrder <= game.order` means
  "available in this game, DLC included".

### Pools (`transform/pools.ts`)

For a game whose version groups are `base + DLC`:

1. Species = species in any of the game's pokedexes ∪ species of any Pokémon with
   `pokemon_moves` rows in the base version group (DLC learnsets are stored under the base group
   upstream; groups 21, 22, 26, 27 and 31 have no rows).
2. For each species, include its team-eligible Pokémon introduced by the game that have learnset
   rows in the game. If no form of the species has rows (dex species without upstream learnsets,
   e.g. Champions), include the default form with an empty learnset (warning).
3. `dex` maps every dex slug of the game listing the species to its number. An empty map means the
   Pokémon is obtainable only by transfer. Colosseum and XD have no dex upstream, so every entry
   there has an empty map; the UI should treat "no dexes" games specially.
4. Sorted by the first dex (in toggle order) that lists the species, its number in it, then
   national dex and Pokémon id; transfer-only entries come last.

National: every team-eligible Pokémon with `dex = {national: speciesId}`. Its learnset is the one
from the newest version group in which that Pokémon has rows, skipping spin-offs with reduced move
pools (Champions, Legends: Z-A, Legends: Arceus, Let's Go; `overrides/learnsets.ts`) unless they
are the only source; a form without rows anywhere borrows its default form's learnset (warning).

### Learnsets (`transform/learnsets.ts`)

Methods 1 level-up, 2 egg, 3 tutor, 4 machine; every other method (reminder, form change,
Stadium, purification, Champions "train", …) is `other`. Duplicate rows collapse; level-up
entries are `[moveId, level]` pairs (level `null` → 0) sorted by level then move; `other` drops
moves already learnable by a primary method. Rows for moves not in moves.json (shadow moves) are
skipped so every referenced move exists.

### Forms (`transform/forms.ts`, `transform/pokemon.ts`, `overrides/forms.ts`, `overrides/evolutions.ts`)

- Entries are keyed by `pokemon.id`; form flags come from the `pokemon_forms` row joined on
  `pokemon_forms.pokemon_id` (never `pokemon_forms.id`), preferring the default row, else the
  lowest `form_order`. Cosmetic-only form rows (Unown letters, Vivillon patterns) are ignored.
- `formKind`: `is_mega` → mega; `-primal` → primal; `-gmax` → gmax; other `is_battle_only` →
  battle; default → default; identifier with `alola|galar|hisui|paldea` (but not a Pikachu cap) →
  regional; otherwise alternate.
- **Unobtainable Pokémon are dropped entirely**: totems (`-totem`), Koraidon's builds, Miraidon's
  modes, Eternamax Eternatus. They are neither team-eligible nor reachable transformations.
- Battle-only forms set `baseFormId` and appear in their base's `battleForms`. The base is the
  species form whose distinguishing tokens all occur in the battle form's identifier
  (`darmanitan-galar-zen` → `darmanitan-galar-standard`, `meowstic-female-mega` →
  `meowstic-female`), else the species default; three exceptions are curated (Ash-Greninja,
  Zygarde Complete, Ultra Necrozma).
- **Mega Stones** are resolved by name: among Mega Stones with the same X/Y/Z suffix, the stem
  sharing the longest prefix with the species identifier wins (`blastoisinite` ↔ Blastoise,
  `latiosite` beats `latiasite` for Latios, `glimmoranite` ↔ Glimmora). Overrides cover Mega
  Rayquaza (no stone), the Primal orbs and Crowned Zacian/Zamazenta (Rusted Sword/Shield). A test
  asserts every Mega/Primal resolves an item or is explicitly stone-less; all 99 currently do
  (98 with an item, Mega Rayquaza without).
- Pokémon without ability rows (Mega Zygarde, Darkrai, Magearna ×2, Zeraora) inherit their base
  form's abilities (warning).
- `displayName` is the species name for default forms, else the English `pokemon_name` of the
  form; `formName` is the English form name (`null` for defaults).
- `showdownName`: the English species name for defaults ("Mr. Mime", "Farfetch’d", "Flabébé");
  forms append Title-Cased form tokens minus the default form's tokens and tokens Showdown omits
  (`breed`, `cap`, `mask`, `plumage`), with `female → F` (`Tauros-Paldea-Combat`, `Indeedee-F`,
  `Toxtricity-Gmax`); exceptions live in `overrides/showdown-names.ts`. Names are unique (checked).
- Evolution: `evolvesFrom` from `pokemon_species.evolves_from_species_id`; `evolvesTo` = species
  that evolve from this one (identical for all forms of a species).
- `evolvesFromPokemonId` (optional in the contract, always emitted) is the exact pre-evolution
  **form**, which the app uses for move inheritance. Upstream only links species, so it is
  derived: the pre-evolution species' team-eligible form sharing the Pokémon's regional token
  (`alola|galar|hisui|paldea`, Pikachu caps excluded), e.g. `darmanitan-galar-standard` ←
  `darumaka-galar` and `goodra-hisui` ← `sliggoo-hisui`; otherwise the species' default form
  (Alolan Raichu ← Pikachu). Evolutions that exist only from a regional form but are default
  forms themselves cannot be derived from identifiers and are curated with sources in
  `overrides/evolutions.ts`: Obstagoon, Perrserker, Cursola, Sirfetch'd, Mr. Rime, Runerigus
  (Galar), Overqwil, Sneasler, Basculegion ♂/♀ (Hisui) and Clodsire (Paldea). Bloodmoon Ursaluna
  is curated as `null` (it never evolves from Ursaring). `null` also means "does not evolve".
  Data without the field (older builds) makes the app fall back to the same token rule.

### History

- `pokemon_types_past`, `pokemon_stats_past`, `pokemon_abilities_past` and `type_efficacy_past`
  hold values valid **up to and including** `generation_id`. They list only what changed, so
  snapshots are folded newest → oldest: the Gen I snapshot of Pikachu carries the Gen V Defense
  change as well as the Gen I Special. Clefairy is `untilGen 5: [normal]`.
- Types past rows replace the whole type list; stats and abilities past rows overlay single
  stats/slots. An empty `ability_id` means the slot did not exist (no Hidden Abilities before
  Gen V).
- The Gen I unified Special stat (`stat_id 9`) is written to both Sp. Atk and Sp. Def.
- `move_changelog` works the other way: its rows hold the **old** values that applied **before**
  `changed_in_version_group_id`. `past[].beforeOrder` is that version group's `order`, ascending.
  Entries are cumulative — each carries every field that differed at that point, including fields
  changed by later revisions — so a consumer takes the first entry whose `beforeOrder` is greater
  than the game's order and overlays its present fields on the current values.

### Moves, abilities, items, type chart, text

- Moves: ids ≥ 10000 and the shadow type are dropped; damage class 1/2/3 → status/physical/special;
  power/accuracy/pp of 0 → `null`; `shortEffect` from `move_effect_prose`.
- Abilities: `is_main_series = 1` only.
- Items: chosen **by category** (the upstream "holdable" flags are incomplete): held items 12/15,
  choice 13, plates 17, species-specific 18, type-enhancement 19, gems 42, Mega Stones 44,
  memories 45, held Z-Crystals 46, berries 3–7, plus items that trigger a battle form (Red/Blue
  Orb). Duplicate identifiers keep the lowest id (`roseli-berry` 723/2279). `sinceGen` is the
  introducing generation of the unlocked form for form items, else the lowest
  `item_game_indices` generation, else 9, clamped to 2–9. `formFor` is the battle form unlocked
  (lowest id when one stone serves several forms). New Mega Stones without prose get a generated
  "Held: Allows X to Mega Evolve into Mega X." effect.
- Shard items: none without held items; Mega Stones and orbs only with Mega Evolution and once
  their form exists in the game; Z-Crystals only with Z-Moves; gems only in Gen V and National;
  everything else by `sinceGen <= generation`.
- Type chart: the 18 battle types in canonical order with their introducing generation; `current`
  has all 18 attackers but stores only non-×1 cells; `past` lists `type_efficacy_past`.
- Species text: genus plus the English entry from the newest version (version-group order, ties
  broken by lower version id), whitespace-normalised.

## Validation and invariants

Each file is parsed with its schema before anything is written. `invariants.ts` then checks the
whole dataset (also run by `data:validate` and the committed-data tests):

- Paldea dex = 400 species, Galar dex = 400, SV pool = 733 species, National = 1,025 species,
  Red & Blue = 151 species; dex toggles SV 3, SwSh 3, Z-A 2.
- Alolan Raichu in Sun & Moon and Sword & Shield but not BDSP; Clefairy Normal through Gen V;
  Gen I Ghost → Psychic ×0 and Bug → Poison ×2; Mega Charizard X/Y use Charizardite X/Y.
- Referential integrity: every pool entry has a learnset (and vice versa) and is team-eligible;
  every move, ability, battle-form item and shard item exists; every game has a shard; Showdown
  names are unique.
- Evolutions: `evolvesFromPokemonId` is a team-eligible form of the `evolvesFrom` species, and is
  `null` for an evolved Pokémon only when curated so (Bloodmoon Ursaluna). The committed-data
  tests also check that every curated key exists and is applied.

## Warnings

Non-fatal data-quality notes are printed by the report (never written to disk). Current run:

- 46 Champions dex species without upstream learnsets (empty learnsets; `limitedData: true`).
- 5 Megas inheriting abilities (see above).

## Known limitations

- **Coarse item availability**: `item_game_indices` lists most items for every later generation,
  so per-game item lists are generation-level approximations (Legends: Z-A and Champions receive
  the full Gen IX held-item list).
- **Dex numbers are species-level**: Kantonian Tauros shows Paldea #223 because upstream numbers
  species, not forms. See [known limitations](known-limitations.md) for this and other
  app-level gaps.
- **Curse** was `???`-typed before Gen V; the schema has no slug for that type, so its type change
  is not recorded in `past`.
- `move_changelog` revisions that only touch priority, target or effect are not represented.
- **Gen I Special** is duplicated into Sp. Atk and Sp. Def.
- **Champions** learnsets use only the "train" method (all moves land in `other`) and cover 208 of
  254 dex species. Legends: Z-A / Champions feature flags are best-effort (`// VERIFY`).
- One `battleFormId` base per battle form: Ultra Necrozma hangs off Dusk Mane only, Zygarde
  Complete off 50% Power Construct only. One `formFor` per item: shared stones (Meowsticite,
  Tatsugirinite, Magearnite) point at the lowest form id; the forward link (`battleForms[].itemId`)
  is exact.
- Island sub-dexes of Sun/Moon and USUM are offered as separate toggles, as upstream models them.
- Showdown names are heuristic for rare forms; the importer matches by normalised id.
