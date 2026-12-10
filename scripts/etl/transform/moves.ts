/**
 * moves.json: battle moves with English names, short effects and their change history.
 */
import type { Move, MoveCategory, MovePast } from '../../../src/data/schema.ts';
import { BATTLE_TYPE_MAX_ID, ENGLISH, SHADOW_MOVE_MIN_ID } from '../config.ts';
import type { Row, Tables } from '../tables.ts';
import { cleanProse, toSlug } from '../text.ts';
import { groupBy, must } from '../util.ts';
import type { TypeSlugOf } from './type-chart.ts';

const CATEGORY_BY_DAMAGE_CLASS: ReadonlyMap<number, MoveCategory> = new Map([
  [1, 'status'],
  [2, 'physical'],
  [3, 'special'],
]);

type PastFields = Omit<MovePast, 'beforeOrder'>;

/** Upstream stores some status moves with power 0; the schema uses `null` for "no value". */
const positiveOrNull = (value: number | null): number | null =>
  value !== null && value > 0 ? value : null;

/**
 * Turns `move_changelog` rows into `Move.past`.
 *
 * Upstream: each row holds the *old* values that applied before `changed_in_version_group_id`
 * (empty = unchanged by that revision). Entries are made cumulative — each one carries every
 * field that differed at that point in time, including fields changed by later revisions — so
 * a consumer resolves a game by taking the first entry (ascending) whose `beforeOrder` is
 * greater than the game's order and overlaying its present fields on the current values.
 */
export function buildMovePast(
  rows: readonly Row<'move_changelog'>[],
  orderOf: (versionGroupId: number) => number,
  typeSlug: TypeSlugOf,
): MovePast[] {
  const newestFirst = [...rows].sort(
    (a, b) => orderOf(b.changed_in_version_group_id) - orderOf(a.changed_in_version_group_id),
  );
  const past: MovePast[] = [];
  let carried: PastFields = {};
  for (const row of newestFirst) {
    const fields: PastFields = { ...carried };
    // Curse was `???` (type 10001) before Gen V; the schema has no slug for it.
    if (row.type_id !== null && row.type_id <= BATTLE_TYPE_MAX_ID) {
      fields.type = typeSlug(row.type_id);
    }
    if (row.power !== null) fields.power = positiveOrNull(row.power);
    if (row.accuracy !== null) fields.accuracy = positiveOrNull(row.accuracy);
    if (row.pp !== null) fields.pp = positiveOrNull(row.pp);
    // Revisions touching only fields the schema does not model (priority, effect, target).
    if (sameFields(fields, carried)) continue;
    carried = fields;
    past.push({ beforeOrder: orderOf(row.changed_in_version_group_id), ...fields });
  }
  return past.reverse();
}

const sameFields = (a: PastFields, b: PastFields): boolean =>
  a.type === b.type && a.power === b.power && a.accuracy === b.accuracy && a.pp === b.pp;

export function isBattleMove(move: Row<'moves'>): boolean {
  return move.id < SHADOW_MOVE_MIN_ID && move.type_id <= BATTLE_TYPE_MAX_ID;
}

export function buildMoves(
  t: Tables,
  orderOf: (versionGroupId: number) => number,
  typeSlug: TypeSlugOf,
): Move[] {
  const names = new Map(
    t.move_names.filter((r) => r.local_language_id === ENGLISH).map((r) => [r.move_id, r.name]),
  );
  const effects = new Map(
    t.move_effect_prose
      .filter((r) => r.local_language_id === ENGLISH)
      .map((r) => [r.move_effect_id, r.short_effect]),
  );
  const changelog = groupBy(t.move_changelog, (r) => r.move_id);
  return t.moves
    .filter(isBattleMove)
    .map((move) => ({
      id: move.id,
      slug: toSlug(move.identifier),
      name: must(names, move.id, 'move name'),
      type: typeSlug(move.type_id),
      category: must(CATEGORY_BY_DAMAGE_CLASS, move.damage_class_id, 'damage class'),
      power: positiveOrNull(move.power),
      accuracy: positiveOrNull(move.accuracy),
      pp: positiveOrNull(move.pp),
      priority: move.priority,
      generation: move.generation_id,
      shortEffect: cleanProse(
        move.effect_id === null ? null : (effects.get(move.effect_id) ?? null),
        move.effect_chance,
      ),
      past: buildMovePast(changelog.get(move.id) ?? [], orderOf, typeSlug),
    }))
    .sort((a, b) => a.id - b.id);
}
