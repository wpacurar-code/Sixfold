import { describe, expect, it } from 'vitest';

import type { TypeSlug } from '../../../src/data/schema.ts';
import type { Row } from '../tables.ts';
import { indexLearnsets } from '../transform/learnsets.ts';
import { buildMovePast } from '../transform/moves.ts';

/** Version-group order lookup mirroring upstream: GS 5, DP 12, BW 15, XY 17, SM 19. */
const ORDER: Record<number, number> = { 3: 5, 8: 12, 11: 15, 15: 17, 17: 19 };
const orderOf = (vg: number) => ORDER[vg] ?? 0;
const typeSlug = (id: number): TypeSlug => (id === 1 ? 'normal' : 'grass');

const change = (vg: number, fields: Partial<Row<'move_changelog'>>): Row<'move_changelog'> => ({
  move_id: 1,
  changed_in_version_group_id: vg,
  type_id: null,
  power: null,
  pp: null,
  accuracy: null,
  ...fields,
});

describe('buildMovePast (move_changelog overlay)', () => {
  it('maps "old values before VG x" to beforeOrder = order of x, ascending', () => {
    const past = buildMovePast(
      [change(11, { power: 35, accuracy: 95 }), change(17, { power: 50 })],
      orderOf,
      typeSlug,
    );
    expect(past).toEqual([
      { beforeOrder: 15, power: 35, accuracy: 95 },
      { beforeOrder: 19, power: 50 },
    ]);
  });

  it('carries fields changed by later revisions into earlier entries (Vine Whip)', () => {
    const past = buildMovePast(
      [change(8, { pp: 10 }), change(15, { power: 35, pp: 15 })],
      orderOf,
      typeSlug,
    );
    expect(past).toEqual([
      { beforeOrder: 12, power: 35, pp: 10 },
      { beforeOrder: 17, power: 35, pp: 15 },
    ]);
  });

  it('maps types and drops revisions with no modelled field', () => {
    const past = buildMovePast(
      [change(3, { type_id: 1 }), change(15, {}), change(17, { type_id: 10001 })],
      orderOf,
      typeSlug,
    );
    expect(past).toEqual([{ beforeOrder: 5, type: 'normal' }]);
  });

  it('normalises a zero power to null', () => {
    expect(buildMovePast([change(3, { power: 0 })], orderOf, typeSlug)).toEqual([
      { beforeOrder: 5, power: null },
    ]);
  });
});

const learn = (
  pokemon: number,
  vg: number,
  move: number,
  method: number,
  level: number | null = null,
): Row<'pokemon_moves'> => ({
  pokemon_id: pokemon,
  version_group_id: vg,
  move_id: move,
  pokemon_move_method_id: method,
  level,
});

describe('indexLearnsets', () => {
  const index = indexLearnsets(
    [
      learn(25, 1, 98, 1, 16),
      learn(25, 1, 98, 1, 16), // duplicate row
      learn(25, 1, 85, 1, 26),
      learn(25, 1, 84, 1, 1),
      learn(25, 1, 98, 1, 1),
      learn(25, 1, 85, 4),
      learn(25, 1, 85, 4),
      learn(25, 1, 86, 2),
      learn(25, 1, 87, 3),
      learn(25, 1, 85, 13), // reminder duplicate of a level-up move
      learn(25, 1, 344, 10), // form change
      learn(25, 1, 10001, 8), // shadow move (unknown)
      learn(25, 1, 33, 1, null),
      learn(26, 2, 85, 4),
    ],
    new Set([33, 84, 85, 86, 87, 98, 344]),
  );

  it('buckets methods, dedupes and sorts level-up by level then move', () => {
    expect(index.get(1)?.get(25)).toEqual({
      levelUp: [
        [33, 0],
        [84, 1],
        [98, 1],
        [98, 16],
        [85, 26],
      ],
      machine: [85],
      egg: [86],
      tutor: [87],
      other: [344],
    });
  });

  it('indexes by version group and pokemon', () => {
    expect(index.get(2)?.get(26)?.machine).toEqual([85]);
    expect(index.get(2)?.get(25)).toBeUndefined();
  });
});
