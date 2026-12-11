/**
 * Data contract between the ETL (`scripts/etl`) and the app.
 *
 * Every JSON file emitted into `public/data` is described here as a Zod schema. The ETL
 * validates its output against these schemas before writing (the build fails on bad data);
 * the app trusts the files at runtime and only checks `schemaVersion`, re-validating fully in
 * development and tests.
 *
 * Conventions
 * - Pokémon, moves, abilities and items are keyed by their PokeAPI numeric ids (stable and
 *   compact, which also keeps share links short).
 * - Types, stats and games are keyed by slugs (small closed sets, readable in URLs).
 * - `Past<T>` entries hold the value that applied *up to and including* `untilGen`.
 *
 * This module must only import `zod`: it is loaded both by Vite and by Node's native
 * TypeScript type stripping in the ETL.
 */
import { z } from 'zod';

export const DATA_SCHEMA_VERSION = 1;

// ---------------------------------------------------------------------------------------------
// Closed vocabularies
// ---------------------------------------------------------------------------------------------

/** The 18 battle types, in the canonical in-game display order. */
export const TYPE_SLUGS = [
  'normal',
  'fire',
  'water',
  'electric',
  'grass',
  'ice',
  'fighting',
  'poison',
  'ground',
  'flying',
  'psychic',
  'bug',
  'rock',
  'ghost',
  'dragon',
  'dark',
  'steel',
  'fairy',
] as const;
export const TypeSlugSchema = z.enum(TYPE_SLUGS);
export type TypeSlug = z.infer<typeof TypeSlugSchema>;

/** Tera types additionally allow Stellar. */
export const TeraTypeSchema = z.union([TypeSlugSchema, z.literal('stellar')]);
export type TeraType = z.infer<typeof TeraTypeSchema>;

export const STAT_KEYS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'] as const;
export const StatKeySchema = z.enum(STAT_KEYS);
export type StatKey = z.infer<typeof StatKeySchema>;

const nonNegInt = z.int().nonnegative();
const posInt = z.int().positive();

/** `[hp, atk, def, spa, spd, spe]`. */
export const StatTupleSchema = z.tuple([
  nonNegInt,
  nonNegInt,
  nonNegInt,
  nonNegInt,
  nonNegInt,
  nonNegInt,
]);
export type StatTuple = z.infer<typeof StatTupleSchema>;

export const TypesSchema = z.union([
  z.tuple([TypeSlugSchema]),
  z.tuple([TypeSlugSchema, TypeSlugSchema]),
]);
export type Types = z.infer<typeof TypesSchema>;

export const MoveCategorySchema = z.enum(['physical', 'special', 'status']);
export type MoveCategory = z.infer<typeof MoveCategorySchema>;

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'kebab-case slug');

// ---------------------------------------------------------------------------------------------
// games.json
// ---------------------------------------------------------------------------------------------

export const GameFeaturesSchema = z.object({
  /** Abilities exist (Gen 3+, not Let's Go / Legends: Arceus). */
  abilities: z.boolean(),
  hiddenAbilities: z.boolean(),
  natures: z.boolean(),
  heldItems: z.boolean(),
  /**
   * - `gen12`: DVs (0–15) + stat experience, single Special stat in Gen 1.
   * - `modern`: IVs (0–31) + EVs (510 total, 252 per stat).
   * - `simplified`: games without EV training in the classic sense (Let's Go AVs,
   *   Legends effort levels). The editor hides EV/IV controls; stats use IV 31 / EV 0.
   */
  statSystem: z.enum(['gen12', 'modern', 'simplified']),
  tera: z.boolean(),
  mega: z.boolean(),
  zMoves: z.boolean(),
  dynamax: z.boolean(),
  /** Physical/special split per move (Gen 4+). Before that, category follows the type. */
  physSpecSplit: z.boolean(),
});
export type GameFeatures = z.infer<typeof GameFeaturesSchema>;

export const GameDexSchema = z.object({
  slug,
  name: z.string().min(1),
  /** DLC name when the dex belongs to an expansion, e.g. "The Teal Mask". */
  dlc: z.string().nullable(),
});
export type GameDex = z.infer<typeof GameDexSchema>;

export const GameSchema = z.object({
  /** Version-group slug of the base game, e.g. `scarlet-violet`; `national` for National mode. */
  slug,
  kind: z.enum(['game', 'national']),
  /** Display name, e.g. "Scarlet & Violet". */
  name: z.string().min(1),
  /** Short label for tight spaces, e.g. "SV". */
  shortName: z.string().min(1),
  generation: z.int().min(1).max(9),
  /** PokeAPI version-group `order`; chronological sort key. */
  order: nonNegInt,
  versions: z.array(z.object({ slug, name: z.string().min(1) })),
  /** Regional dexes; DLC dexes appear here as toggles. Empty for games without a dex mapping. */
  dexes: z.array(GameDexSchema),
  features: GameFeaturesSchema,
  /** Signature colour of the game (hex), used for badges and the team card. */
  accent: z.string().regex(/^#[0-9a-f]{6}$/i),
  /** True when the upstream data is known to be incomplete for this game. */
  limitedData: z.boolean(),
});
export type Game = z.infer<typeof GameSchema>;

export const GamesFileSchema = z.object({
  schemaVersion: z.literal(DATA_SCHEMA_VERSION),
  /** Sorted by `order`, newest last; `national` is always last. */
  games: z.array(GameSchema).min(1),
});
export type GamesFile = z.infer<typeof GamesFileSchema>;

// ---------------------------------------------------------------------------------------------
// pokemon.json
// ---------------------------------------------------------------------------------------------

export const FormKindSchema = z.enum([
  /** The species' default form. */
  'default',
  /** Alolan / Galarian / Hisuian / Paldean variants. */
  'regional',
  /** Other team-eligible alternate forms (Rotom appliances, Urshifu styles, …). */
  'alternate',
  'mega',
  'primal',
  'gmax',
  /** Other battle-only forms (Zen Mode, Blade Forme, …). */
  'battle',
]);
export type FormKind = z.infer<typeof FormKindSchema>;

export const AbilitySlotsSchema = z.object({
  primary: posInt.nullable(),
  secondary: posInt.nullable(),
  hidden: posInt.nullable(),
});
export type AbilitySlots = z.infer<typeof AbilitySlotsSchema>;

export const BattleFormSchema = z.object({
  pokemonId: posInt,
  kind: z.enum(['mega', 'primal', 'gmax', 'battle']),
  /** Item required to transform (Mega Stone, Primal Orb); `null` when none is needed. */
  itemId: posInt.nullable(),
  /** Version-group order in which this form was introduced. */
  introducedOrder: nonNegInt,
});
export type BattleForm = z.infer<typeof BattleFormSchema>;

export const PokemonEntrySchema = z.object({
  /** PokeAPI `pokemon.id` (default forms 1–1025, alternate forms 10001+). Keys sprites too. */
  id: posInt,
  slug,
  speciesId: posInt,
  speciesSlug: slug,
  /** English species name, e.g. "Raichu". */
  name: z.string().min(1),
  /** Full English name including the form, e.g. "Alolan Raichu". */
  displayName: z.string().min(1),
  /** Form label, e.g. "Alolan Form"; `null` for default forms. */
  formName: z.string().nullable(),
  /** Pokémon Showdown species name, e.g. "Raichu-Alola". */
  showdownName: z.string().min(1),
  /** National dex number (= species id). */
  nationalDex: posInt,
  /** Generation in which the species was introduced. */
  generation: z.int().min(1).max(9),
  formKind: FormKindSchema,
  isDefault: z.boolean(),
  battleOnly: z.boolean(),
  /** Version-group order in which this form was introduced. */
  introducedOrder: nonNegInt,
  types: TypesSchema,
  pastTypes: z.array(z.object({ untilGen: posInt, types: TypesSchema })),
  stats: StatTupleSchema,
  pastStats: z.array(z.object({ untilGen: posInt, stats: StatTupleSchema })),
  abilities: AbilitySlotsSchema,
  pastAbilities: z.array(z.object({ untilGen: posInt, abilities: AbilitySlotsSchema })),
  /** Battle-only transformations reachable from this Pokémon (megas, primals, gmax). */
  battleForms: z.array(BattleFormSchema),
  /** For battle-only forms: the team-eligible base Pokémon id. */
  baseFormId: posInt.nullable(),
  isLegendary: z.boolean(),
  isMythical: z.boolean(),
  isBaby: z.boolean(),
  /** Female ratio in eighths; -1 = genderless. */
  genderRate: z.int().min(-1).max(8),
  /** Species ids this species evolves from / into. */
  evolvesFrom: posInt.nullable(),
  /**
   * The exact pre-evolution form (pokemon id) this Pokémon evolves from, and inherits moves
   * from: Paldean Wooper for Clodsire, Galarian Darumaka for Galarian Darmanitan, Pikachu for
   * Alolan Raichu. `null` when it does not evolve from anything (or, like Bloodmoon Ursaluna,
   * cannot be obtained by evolution). Optional for backward compatibility: when absent,
   * consumers fall back to `evolvesFrom` (same regional form, else the species' default form).
   */
  evolvesFromPokemonId: posInt.nullable().optional(),
  evolvesTo: z.array(posInt),
  evolutionChainId: posInt.nullable(),
  heightDm: nonNegInt,
  weightHg: nonNegInt,
  color: z.string(),
});
export type PokemonEntry = z.infer<typeof PokemonEntrySchema>;

export const PokemonFileSchema = z.object({
  schemaVersion: z.literal(DATA_SCHEMA_VERSION),
  /** Sorted by national dex, then form order. */
  pokemon: z.array(PokemonEntrySchema).min(1),
});
export type PokemonFile = z.infer<typeof PokemonFileSchema>;

// ---------------------------------------------------------------------------------------------
// moves.json / abilities.json / items.json
// ---------------------------------------------------------------------------------------------

export const MovePastSchema = z.object({
  /** These values applied to every version group whose `order` is strictly below this. */
  beforeOrder: posInt,
  type: TypeSlugSchema.optional(),
  power: posInt.nullable().optional(),
  accuracy: posInt.nullable().optional(),
  pp: posInt.nullable().optional(),
});
export type MovePast = z.infer<typeof MovePastSchema>;

export const MoveSchema = z.object({
  id: posInt,
  slug,
  name: z.string().min(1),
  type: TypeSlugSchema,
  category: MoveCategorySchema,
  /** `null` for status moves and variable-power moves. */
  power: posInt.nullable(),
  /** `null` = never misses. */
  accuracy: posInt.nullable(),
  pp: posInt.nullable(),
  priority: z.int(),
  generation: z.int().min(1).max(9),
  shortEffect: z.string(),
  /** Ascending by `beforeOrder`. */
  past: z.array(MovePastSchema),
});
export type Move = z.infer<typeof MoveSchema>;

export const MovesFileSchema = z.object({
  schemaVersion: z.literal(DATA_SCHEMA_VERSION),
  moves: z.array(MoveSchema).min(1),
});
export type MovesFile = z.infer<typeof MovesFileSchema>;

export const AbilitySchema = z.object({
  id: posInt,
  slug,
  name: z.string().min(1),
  generation: z.int().min(3).max(9),
  shortEffect: z.string(),
});
export type Ability = z.infer<typeof AbilitySchema>;

export const AbilitiesFileSchema = z.object({
  schemaVersion: z.literal(DATA_SCHEMA_VERSION),
  abilities: z.array(AbilitySchema).min(1),
});
export type AbilitiesFile = z.infer<typeof AbilitiesFileSchema>;

export const ItemCategorySchema = z.enum([
  'held',
  'choice',
  'type-boost',
  'plate',
  'species',
  'mega-stone',
  'z-crystal',
  'memory',
  'gem',
  'berry',
  'other',
]);
export type ItemCategory = z.infer<typeof ItemCategorySchema>;

export const ItemSchema = z.object({
  id: posInt,
  slug,
  name: z.string().min(1),
  category: ItemCategorySchema,
  /** First generation the item exists in (coarse; see docs/data-pipeline.md). */
  sinceGen: z.int().min(2).max(9),
  shortEffect: z.string(),
  /**
   * Mega stones / orbs: the first battle form this item unlocks. Informational only — a stone can
   * serve several forms (Meowsticite), so resolve forms via `PokemonEntry.battleForms[].itemId`.
   */
  formFor: posInt.nullable(),
});
export type Item = z.infer<typeof ItemSchema>;

export const ItemsFileSchema = z.object({
  schemaVersion: z.literal(DATA_SCHEMA_VERSION),
  items: z.array(ItemSchema).min(1),
});
export type ItemsFile = z.infer<typeof ItemsFileSchema>;

// ---------------------------------------------------------------------------------------------
// type-chart.json
// ---------------------------------------------------------------------------------------------

export const DamageFactorSchema = z.union([
  z.literal(0),
  z.literal(0.5),
  z.literal(1),
  z.literal(2),
]);
export type DamageFactor = z.infer<typeof DamageFactorSchema>;

export const TypeChartFileSchema = z.object({
  schemaVersion: z.literal(DATA_SCHEMA_VERSION),
  types: z.array(
    z.object({
      slug: TypeSlugSchema,
      name: z.string().min(1),
      /** Generation the type was introduced (Steel/Dark 2, Fairy 6). */
      generation: z.int().min(1).max(9),
    }),
  ),
  /**
   * Current matchups, attacker → defender → factor. Only non-neutral cells are stored; a
   * missing cell means ×1.
   */
  current: z.record(TypeSlugSchema, z.partialRecord(TypeSlugSchema, DamageFactorSchema)),
  /** Historical overrides: `factor` applied up to and including `untilGen`. */
  past: z.array(
    z.object({
      untilGen: posInt,
      attacker: TypeSlugSchema,
      defender: TypeSlugSchema,
      factor: DamageFactorSchema,
    }),
  ),
});
export type TypeChartFile = z.infer<typeof TypeChartFileSchema>;

// ---------------------------------------------------------------------------------------------
// species-text.json (lazy)
// ---------------------------------------------------------------------------------------------

export const SpeciesTextFileSchema = z.object({
  schemaVersion: z.literal(DATA_SCHEMA_VERSION),
  /** Keyed by species id (as a string, JSON object key). */
  species: z.record(
    z.string().regex(/^\d+$/),
    z.object({
      /** e.g. "Seed Pokémon". */
      genus: z.string(),
      /** Latest English Pokédex entry, whitespace-normalised. */
      flavorText: z.string(),
    }),
  ),
});
export type SpeciesTextFile = z.infer<typeof SpeciesTextFileSchema>;

// ---------------------------------------------------------------------------------------------
// vg/<game>.json — one shard per selectable game (and `national`)
// ---------------------------------------------------------------------------------------------

export const LearnsetSchema = z.object({
  /** `[moveId, level]`, sorted by level then move id. */
  levelUp: z.array(z.tuple([posInt, nonNegInt])),
  machine: z.array(posInt),
  egg: z.array(posInt),
  tutor: z.array(posInt),
  /** Every other method (reminder, form change, light-ball egg, purification, …). */
  other: z.array(posInt),
});
export type Learnset = z.infer<typeof LearnsetSchema>;

export const PoolEntrySchema = z.object({
  /** Team-eligible pokemon id (never a battle-only form). */
  id: posInt,
  /**
   * Regional dex numbers keyed by dex slug (0 is valid: Victini is #000 in Unova). Empty when the Pokémon is only obtainable by
   * transfer (e.g. via HOME) — the UI exposes those behind a "Transfer only" toggle.
   */
  dex: z.record(slug, nonNegInt),
});
export type PoolEntry = z.infer<typeof PoolEntrySchema>;

export const GameShardSchema = z.object({
  schemaVersion: z.literal(DATA_SCHEMA_VERSION),
  game: slug,
  /** Sorted by the first dex's number, then national dex. */
  pool: z.array(PoolEntrySchema),
  /** Keyed by pokemon id (string). Covers every pool entry. */
  learnsets: z.record(z.string().regex(/^\d+$/), LearnsetSchema),
  /** Held-item ids usable in this game (empty when the game has no held items). */
  items: z.array(posInt),
});
export type GameShard = z.infer<typeof GameShardSchema>;

// ---------------------------------------------------------------------------------------------
// manifest.json — the only file fetched without a content hash
// ---------------------------------------------------------------------------------------------

export const ManifestSchema = z.object({
  schemaVersion: z.literal(DATA_SCHEMA_VERSION),
  source: z.object({
    repo: z.string(),
    sha: z.string().regex(/^[0-9a-f]{7,40}$/),
    /** Commit date of the pinned upstream revision (keeps output deterministic). */
    committedAt: z.string(),
  }),
  /** Paths relative to `/data/`, content-hashed, e.g. `pokemon.3f9a1c2b.json`. */
  files: z.object({
    games: z.string(),
    pokemon: z.string(),
    moves: z.string(),
    abilities: z.string(),
    items: z.string(),
    typeChart: z.string(),
    speciesText: z.string(),
  }),
  /** Game slug → shard path, e.g. `vg/scarlet-violet.a1b2c3d4.json`. */
  shards: z.record(slug, z.string()),
});
export type Manifest = z.infer<typeof ManifestSchema>;
