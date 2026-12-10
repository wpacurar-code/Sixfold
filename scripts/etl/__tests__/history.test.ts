import { describe, expect, it } from 'vitest';

import type { StatTuple, TypeSlug, Types } from '../../../src/data/schema.ts';
import {
  applyPastAbilities,
  applyPastStats,
  applyPastTypes,
  foldPast,
  toAbilitySlots,
  toTypes,
} from '../transform/history.ts';

const SLUGS: Record<number, TypeSlug> = { 1: 'normal', 3: 'flying', 13: 'electric', 18: 'fairy' };
const typeSlug = (id: number): TypeSlug => {
  const slug = SLUGS[id];
  if (slug === undefined) throw new Error(`unknown type ${String(id)}`);
  return slug;
};

describe('foldPast', () => {
  it('returns no snapshots without past rows', () => {
    expect(foldPast<Types, { generation_id: number }>(['fairy'], [], (s) => s)).toEqual([]);
  });

  it('treats generation_id as "valid up to and including" (Clefairy: Normal through Gen V)', () => {
    const past = foldPast<
      Types,
      { generation_id: number; type_id: number; slot: number; pokemon_id: number }
    >(
      ['fairy'],
      [{ pokemon_id: 35, generation_id: 5, type_id: 1, slot: 1 }],
      applyPastTypes(typeSlug),
    );
    expect(past).toEqual([{ untilGen: 5, value: ['normal'] }]);
  });

  it('accumulates overlays from newer to older generations', () => {
    const rows = [
      { pokemon_id: 25, generation_id: 1, stat_id: 9, base_stat: 50 },
      { pokemon_id: 25, generation_id: 5, stat_id: 3, base_stat: 30 },
    ];
    const current: StatTuple = [35, 55, 40, 50, 50, 90];
    expect(foldPast(current, rows, applyPastStats)).toEqual([
      // Gen I carries the Gen V Defense change as well as the unified Special stat.
      { untilGen: 1, value: [35, 55, 30, 50, 50, 90] },
      { untilGen: 5, value: [35, 55, 30, 50, 50, 90] },
    ]);
  });
});

describe('past stats', () => {
  it('writes the Gen I Special stat to both Sp. Atk and Sp. Def', () => {
    const next = applyPastStats(
      [78, 84, 78, 109, 85, 100],
      [{ pokemon_id: 6, generation_id: 1, stat_id: 9, base_stat: 85 }],
    );
    expect(next).toEqual([78, 84, 78, 85, 85, 100]);
  });

  it('ignores unknown stat ids', () => {
    const current: StatTuple = [1, 2, 3, 4, 5, 6];
    expect(
      applyPastStats(current, [{ pokemon_id: 1, generation_id: 1, stat_id: 7, base_stat: 99 }]),
    ).toEqual(current);
  });
});

describe('types', () => {
  it('orders types by slot', () => {
    expect(
      toTypes(
        [
          { slot: 2, type_id: 3 },
          { slot: 1, type_id: 1 },
        ],
        typeSlug,
      ),
    ).toEqual(['normal', 'flying']);
  });

  it('requires at least one type', () => {
    expect(() => toTypes([], typeSlug)).toThrow(/at least one type/);
  });
});

describe('abilities', () => {
  const current = toAbilitySlots([
    { pokemon_id: 25, ability_id: 9, slot: 1 },
    { pokemon_id: 25, ability_id: 31, slot: 3 },
  ]);

  it('maps slots 1/2/3 to primary/secondary/hidden', () => {
    expect(current).toEqual({ primary: 9, secondary: null, hidden: 31 });
  });

  it('treats an empty ability_id as "slot did not exist"', () => {
    expect(
      applyPastAbilities(current, [
        { pokemon_id: 25, generation_id: 4, ability_id: null, slot: 3 },
      ]),
    ).toEqual({ primary: 9, secondary: null, hidden: null });
  });

  it('rejects unknown slots', () => {
    expect(() => toAbilitySlots([{ pokemon_id: 1, ability_id: 1, slot: 4 }])).toThrow(/slot 4/);
  });
});
