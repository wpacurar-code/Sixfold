import { describe, expect, it } from 'vitest';

import { fixtureContext, fixtureItem } from '@/test/fixtures/data';

import { gameItems, groupItems } from './items';

describe('gameItems', () => {
  it('resolves the shard items sorted by name, memoised per context', () => {
    const ctx = fixtureContext('scarlet-violet');
    const items = gameItems(ctx);
    expect(items.length).toBe(ctx.shard.items.length);
    expect(items.map((i) => i.name)).toEqual(
      items.map((i) => i.name).toSorted((a, b) => a.localeCompare(b, 'en')),
    );
    expect(gameItems(ctx)).toBe(items);
  });

  it('is empty in games without held items', () => {
    expect(gameItems(fixtureContext('red-blue'))).toEqual([]);
  });
});

describe('groupItems', () => {
  const items = gameItems(fixtureContext('national'));

  it('groups by category in display order and drops empty groups', () => {
    const groups = groupItems(items);
    const ids = groups.map((g) => g.id);
    expect(ids[0]).toBe('held');
    expect(ids).not.toContain('featured');
    expect(ids.indexOf('berry')).toBeLessThan(ids.indexOf('mega-stone'));
    expect(groups.every((g) => g.items.length > 0)).toBe(true);
    expect(groups.flatMap((g) => g.items)).toHaveLength(items.length);
  });

  it('pins featured items first, in the given order', () => {
    const y = fixtureItem('charizardite-y').id;
    const x = fixtureItem('charizardite-x').id;
    const groups = groupItems(items, [y, x]);
    expect(groups[0]?.label).toBe('For this Pokémon');
    expect(groups[0]?.items.map((i) => i.id)).toEqual([y, x]);
    expect(groups.find((g) => g.id === 'mega-stone')).toBeUndefined();
  });
});
