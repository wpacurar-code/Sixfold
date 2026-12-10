/**
 * Learnset indexing: `pokemon_moves` rows → `Learnset` per (version group, pokemon).
 */
import type { Learnset } from '../../../src/data/schema.ts';
import type { Row } from '../tables.ts';
import { byNumber, compareTuples } from '../util.ts';

/** `pokemon_move_methods` ids with a dedicated bucket; every other method is `other`. */
const METHOD = { levelUp: 1, egg: 2, tutor: 3, machine: 4 } as const;

/** version group id → pokemon id → learnset. */
export type LearnsetIndex = ReadonlyMap<number, ReadonlyMap<number, Learnset>>;

interface Accumulator {
  readonly levelUp: Map<string, [number, number]>;
  readonly machine: Set<number>;
  readonly egg: Set<number>;
  readonly tutor: Set<number>;
  readonly other: Set<number>;
}

const emptyAccumulator = (): Accumulator => ({
  levelUp: new Map(),
  machine: new Set(),
  egg: new Set(),
  tutor: new Set(),
  other: new Set(),
});

function add(acc: Accumulator, row: Row<'pokemon_moves'>): void {
  const move = row.move_id;
  switch (row.pokemon_move_method_id) {
    case METHOD.levelUp: {
      const level = row.level ?? 0;
      acc.levelUp.set(`${String(move)}@${String(level)}`, [move, level]);
      break;
    }
    case METHOD.machine:
      acc.machine.add(move);
      break;
    case METHOD.egg:
      acc.egg.add(move);
      break;
    case METHOD.tutor:
      acc.tutor.add(move);
      break;
    default:
      acc.other.add(move);
  }
}

const sorted = (values: Iterable<number>): number[] => [...values].sort(byNumber);

/**
 * Finalises an accumulator: duplicate rows collapse, arrays are sorted, and `other` drops
 * moves already learnable through a primary method (e.g. Move Reminder duplicates).
 */
function finish(acc: Accumulator): Learnset {
  const primary = new Set<number>([
    ...[...acc.levelUp.values()].map(([move]) => move),
    ...acc.machine,
    ...acc.egg,
    ...acc.tutor,
  ]);
  return {
    levelUp: [...acc.levelUp.values()].sort((a, b) => compareTuples([a[1], a[0]], [b[1], b[0]])),
    machine: sorted(acc.machine),
    egg: sorted(acc.egg),
    tutor: sorted(acc.tutor),
    other: sorted([...acc.other].filter((move) => !primary.has(move))),
  };
}

/**
 * Builds the learnset index. Rows referencing moves outside `knownMoves` (shadow moves) are
 * skipped so that every emitted move id resolves in moves.json.
 */
export function indexLearnsets(
  rows: readonly Row<'pokemon_moves'>[],
  knownMoves: ReadonlySet<number>,
): LearnsetIndex {
  const accs = new Map<number, Map<number, Accumulator>>();
  for (const row of rows) {
    if (!knownMoves.has(row.move_id)) continue;
    let byPokemon = accs.get(row.version_group_id);
    if (!byPokemon) {
      byPokemon = new Map();
      accs.set(row.version_group_id, byPokemon);
    }
    let acc = byPokemon.get(row.pokemon_id);
    if (!acc) {
      acc = emptyAccumulator();
      byPokemon.set(row.pokemon_id, acc);
    }
    add(acc, row);
  }
  return new Map(
    [...accs].map(([vg, byPokemon]) => [
      vg,
      new Map([...byPokemon].map(([pokemon, acc]) => [pokemon, finish(acc)])),
    ]),
  );
}

export const EMPTY_LEARNSET: Learnset = { levelUp: [], machine: [], egg: [], tutor: [], other: [] };
