import type {
  AbilitySlots,
  Game,
  Move,
  MoveCategory,
  MovePast,
  PokemonEntry,
  StatTuple,
  TypeSlug,
  Types,
} from '@/data/schema';

export interface ResolvedPokemon {
  readonly entry: PokemonEntry;
  /** Typing as of the game's generation (applies `pastTypes`). */
  readonly types: Types;
  /** Base stats as of the game's generation (applies `pastStats`). */
  readonly stats: StatTuple;
  /** Abilities as of the game's generation; all `null` when the game has no abilities. */
  readonly abilities: AbilitySlots;
}

export interface ResolvedMove {
  readonly move: Move;
  readonly type: TypeSlug;
  /** Pre-split games derive the category from the move's type. */
  readonly category: MoveCategory;
  readonly power: number | null;
  readonly accuracy: number | null;
  readonly pp: number | null;
}

const NO_ABILITIES: AbilitySlots = { primary: null, secondary: null, hidden: null };

/**
 * Picks the historical value in force in `gen`: `Past` rows apply up to and including
 * `untilGen`, so the row with the smallest `untilGen ≥ gen` wins; otherwise the current value.
 */
function valueAsOf<T, R extends { readonly untilGen: number }>(
  current: T,
  past: readonly R[],
  pick: (row: R) => T,
  gen: number,
): T {
  let best: R | undefined;
  for (const row of past) {
    if (row.untilGen >= gen && (!best || row.untilGen < best.untilGen)) best = row;
  }
  return best ? pick(best) : current;
}

/** Types, base stats and abilities of a Pokémon as they were in `game`. */
export function resolvePokemon(entry: PokemonEntry, game: Game): ResolvedPokemon {
  const gen = game.generation;
  const { features } = game;
  const abilities = valueAsOf(entry.abilities, entry.pastAbilities, (p) => p.abilities, gen);
  return {
    entry,
    types: valueAsOf(entry.types, entry.pastTypes, (p) => p.types, gen),
    stats: valueAsOf(entry.stats, entry.pastStats, (p) => p.stats, gen),
    abilities: !features.abilities
      ? NO_ABILITIES
      : features.hiddenAbilities
        ? abilities
        : { ...abilities, hidden: null },
  };
}

/** Types whose damaging moves were physical before the Gen 4 physical/special split. */
const PHYSICAL_TYPES: ReadonlySet<TypeSlug> = new Set([
  'normal',
  'fighting',
  'flying',
  'poison',
  'ground',
  'rock',
  'bug',
  'ghost',
  'steel',
]);

/** Category a damaging move of `type` had before the physical/special split. */
export function preSplitCategory(type: TypeSlug): Exclude<MoveCategory, 'status'> {
  return PHYSICAL_TYPES.has(type) ? 'physical' : 'special';
}

/**
 * Value of one move field in a game of order `order`. `past` rows are snapshots of the old
 * values recorded at each change (ascending `beforeOrder`), and each row only carries the fields
 * that changed then. The value in force is therefore the one in the earliest row after the game
 * that mentions the field, or the current value when no later change touched it.
 */
function moveFieldAsOf<T>(
  current: T,
  past: readonly MovePast[],
  order: number,
  pick: (row: MovePast) => T | undefined,
): T {
  let best: { readonly beforeOrder: number; readonly value: T } | undefined;
  for (const row of past) {
    const value = pick(row);
    if (value === undefined || row.beforeOrder <= order) continue;
    if (!best || row.beforeOrder < best.beforeOrder) best = { beforeOrder: row.beforeOrder, value };
  }
  return best ? best.value : current;
}

/** Type, category, power, accuracy and PP of a move as they were in `game`. */
export function resolveMove(move: Move, game: Game): ResolvedMove {
  const { order } = game;
  const type = moveFieldAsOf(move.type, move.past, order, (row) => row.type);
  const category =
    move.category === 'status' || game.features.physSpecSplit
      ? move.category
      : preSplitCategory(type);
  return {
    move,
    type,
    category,
    power: moveFieldAsOf(move.power, move.past, order, (row) => row.power),
    accuracy: moveFieldAsOf(move.accuracy, move.past, order, (row) => row.accuracy),
    pp: moveFieldAsOf(move.pp, move.past, order, (row) => row.pp),
  };
}

/** Sum of the six base stats. */
export function baseStatTotal(stats: StatTuple): number {
  return stats.reduce((sum, value) => sum + value, 0);
}
