import { describe, expect, it } from 'vitest';

import { fixtureContext, fixtureMove, fixturePokemon } from '@/test/fixtures/data';

import { learnDetail, learnLabel, moveOptions, primarySource, sortMoves } from './moves';
import { scoreMatch } from './search';

const sv = fixtureContext('scarlet-violet');
const garchomp = fixturePokemon('garchomp').id;
const gible = fixturePokemon('gible').id;

describe('moveOptions', () => {
  it('lists only learnable moves, resolved for the game, and is memoised', () => {
    const options = moveOptions(garchomp, sv);
    const names = options.map((o) => o.name);
    expect(names).toContain('Earthquake');
    expect(names).not.toContain('Spore');
    expect(moveOptions(garchomp, sv)).toBe(options);
  });

  it('labels inherited moves with the pre-evolution', () => {
    const dragonClaw = moveOptions(garchomp, sv).find(
      (o) => o.id === fixtureMove('dragon-claw').id,
    );
    expect(dragonClaw?.learnLabel).toBe('via Gible');
  });
});

describe('learn labels', () => {
  it('prefers own level-up sources, then TMs, then inherited ones', () => {
    const sources = [
      { method: 'egg', level: null, via: gible },
      { method: 'machine', level: null, via: null },
      { method: 'level-up', level: 42, via: null },
    ] as const;
    expect(primarySource(sources)?.method).toBe('level-up');
    expect(learnLabel(sources, sv)).toBe('Lv. 42');
    expect(learnLabel([{ method: 'machine', level: null, via: null }], sv)).toBe('TM');
    expect(learnLabel([{ method: 'egg', level: null, via: null }], sv)).toBe('Egg');
    expect(learnLabel([{ method: 'level-up', level: 0, via: null }], sv)).toBe('Evo.');
    expect(learnLabel([], sv)).toBe('');
    expect(learnDetail(sources, sv)).toBe('via Gible (Egg), TM, Lv. 42');
  });
});

describe('sortMoves', () => {
  const options = moveOptions(garchomp, sv);

  it('sorts by name', () => {
    const names = sortMoves(options, 'name').map((o) => o.name);
    expect(names).toEqual(names.toSorted((a, b) => a.localeCompare(b, 'en')));
  });

  it('sorts by power, strongest first, powerless moves last', () => {
    const powers = sortMoves(options, 'power').map((o) => o.resolved.power ?? -1);
    expect(powers).toEqual(powers.toSorted((a, b) => b - a));
  });

  it('sorts by canonical type order', () => {
    const sorted = sortMoves(options, 'type');
    const types = sorted.map((o) => o.resolved.type);
    expect(types.indexOf('normal')).toBeLessThan(types.indexOf('ground'));
    expect(types.lastIndexOf('ground')).toBeLessThan(types.indexOf('dragon'));
  });
});

describe('scoreMatch', () => {
  it('ranks name prefix over word prefix over substring over extra terms', () => {
    expect(scoreMatch('', 'Leftovers')).toBe(1);
    expect(scoreMatch('left', 'Leftovers')).toBeGreaterThan(scoreMatch('orb', 'Life Orb'));
    expect(scoreMatch('orb', 'Life Orb')).toBeGreaterThan(scoreMatch('over', 'Leftovers'));
    expect(scoreMatch('lifeorb', 'Life Orb')).toBeGreaterThan(0);
    expect(scoreMatch('restores', 'Leftovers', ['Restores 1/16 max HP'])).toBeGreaterThan(0);
    expect(scoreMatch('ground', 'Earthquake', ['ground', 'physical'])).toBe(0.4);
  });

  it('rejects scattered-letter matches and ignores accents', () => {
    expect(scoreMatch('lvs', 'Leftovers', ['Restores HP'])).toBe(0);
    expect(scoreMatch('flabebe', 'Flabébé')).toBe(1);
  });
});
