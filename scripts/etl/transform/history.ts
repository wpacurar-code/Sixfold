/**
 * Folding of PokeAPI's `*_past` tables into cumulative snapshots.
 *
 * Upstream semantics: a `*_past` row holds a value that applied up to and including its
 * `generation_id`; values without a past row equal the current ones. Rows only list what
 * changed, so the snapshot for generation g is "current, overlaid by every past row with
 * generation >= g, the lowest generation winning".
 */
import {
  STAT_KEYS,
  type AbilitySlots,
  type StatTuple,
  type TypeSlug,
  type Types,
} from '../../../src/data/schema.ts';
import type { Row } from '../tables.ts';
import { groupBy } from '../util.ts';

export interface PastSnapshot<T> {
  readonly untilGen: number;
  readonly value: T;
}

/**
 * Generic fold: walks past generations newest → oldest, applying each generation's rows on top
 * of the previous snapshot. Returns snapshots ascending by `untilGen`.
 */
export function foldPast<T, R extends { generation_id: number }>(
  current: T,
  rows: readonly R[],
  apply: (snapshot: T, rows: readonly R[]) => T,
): PastSnapshot<T>[] {
  const byGen = [...groupBy(rows, (r) => r.generation_id)].sort(([a], [b]) => b - a);
  const snapshots: PastSnapshot<T>[] = [];
  let snapshot = current;
  for (const [untilGen, genRows] of byGen) {
    snapshot = apply(snapshot, genRows);
    snapshots.push({ untilGen, value: snapshot });
  }
  return snapshots.reverse();
}

/** Converts slot-ordered `{slot, type_id}` rows into the schema's 1–2 type tuple. */
export function toTypes(
  rows: readonly { slot: number; type_id: number }[],
  typeSlug: (typeId: number) => TypeSlug,
): Types {
  const [first, second] = [...rows].sort((a, b) => a.slot - b.slot).map((r) => typeSlug(r.type_id));
  if (first === undefined) throw new Error('A Pokémon needs at least one type');
  return second === undefined ? [first] : [first, second];
}

/** A generation's `pokemon_types_past` rows replace the whole type list. */
export const applyPastTypes =
  (typeSlug: (typeId: number) => TypeSlug) =>
  (_snapshot: Types, rows: readonly Row<'pokemon_types_past'>[]): Types =>
    toTypes(rows, typeSlug);

/** Upstream `stat_id`s 1–6 map onto the tuple; 9 is the Generation I unified Special stat. */
const SPECIAL_STAT_ID = 9;

/**
 * Overlays `pokemon_stats_past` rows. The Gen I Special stat is written to both Sp. Atk and
 * Sp. Def so Gen I consumers can read either.
 */
export function applyPastStats(
  snapshot: StatTuple,
  rows: readonly Row<'pokemon_stats_past'>[],
): StatTuple {
  const next: StatTuple = [...snapshot];
  for (const row of rows) {
    if (row.stat_id === SPECIAL_STAT_ID) {
      next[3] = row.base_stat;
      next[4] = row.base_stat;
    } else if (row.stat_id >= 1 && row.stat_id <= STAT_KEYS.length) {
      next[row.stat_id - 1] = row.base_stat;
    }
  }
  return next;
}

const ABILITY_SLOT_KEYS = { 1: 'primary', 2: 'secondary', 3: 'hidden' } as const;

function abilitySlotKey(slot: number): keyof AbilitySlots {
  if (slot === 1 || slot === 2 || slot === 3) return ABILITY_SLOT_KEYS[slot];
  throw new Error(`Unknown ability slot ${String(slot)}`);
}

/** Builds the current ability slots from `pokemon_abilities` rows. */
export function toAbilitySlots(rows: readonly Row<'pokemon_abilities'>[]): AbilitySlots {
  const slots: AbilitySlots = { primary: null, secondary: null, hidden: null };
  for (const row of rows) slots[abilitySlotKey(row.slot)] = row.ability_id;
  return slots;
}

/** Overlays `pokemon_abilities_past` rows; an empty `ability_id` means the slot did not exist. */
export function applyPastAbilities(
  snapshot: AbilitySlots,
  rows: readonly Row<'pokemon_abilities_past'>[],
): AbilitySlots {
  const next: AbilitySlots = { ...snapshot };
  for (const row of rows) next[abilitySlotKey(row.slot)] = row.ability_id;
  return next;
}
