import { describe, expect, it } from 'vitest';

import { fixtureContext, fixturePokemon } from '@/test/fixtures/data';

import { cardData, cardLabel } from './card-data';
import {
  abilityList,
  defenseGroups,
  evolutionStages,
  formatHeight,
  formatMultiplier,
  formatWeight,
  poolMoves,
  statRecord,
} from './pokemon-info';

const sv = fixtureContext('scarlet-violet');
const rb = fixtureContext('red-blue');

const slugs = (stages: ReturnType<typeof evolutionStages>) =>
  stages.map((stage) => stage.map((member) => member.entry.slug));

describe('evolutionStages', () => {
  it('returns the whole line from the base form, whichever stage is opened', () => {
    const expected = [['gible'], ['gabite'], ['garchomp']];
    expect(slugs(evolutionStages(fixturePokemon('gabite'), sv))).toEqual(expected);
    expect(slugs(evolutionStages(fixturePokemon('garchomp'), sv))).toEqual(expected);
  });

  it('flags members that are not in the game pool', () => {
    const [stage] = evolutionStages(fixturePokemon('gible'), sv);
    expect(stage?.[0]?.inPool).toBe(true);
  });

  it('leaves out species introduced after the game', () => {
    expect(slugs(evolutionStages(fixturePokemon('pikachu'), rb))).toEqual([
      ['pikachu'],
      ['raichu'],
    ]);
    expect(slugs(evolutionStages(fixturePokemon('pikachu'), sv))[0]).toEqual(['pichu']);
  });

  it('keeps a regional form in its own line', () => {
    expect(slugs(evolutionStages(fixturePokemon('raichu-alola'), sv))).toEqual([
      ['pichu'],
      ['pikachu'],
      ['raichu-alola'],
    ]);
  });
});

describe('defenseGroups', () => {
  it('groups attacking types by multiplier, most dangerous first', () => {
    const groups = defenseGroups(['dragon', 'ground'], sv);
    expect(groups.map((g) => [g.multiplier, g.types])).toEqual([
      [4, ['ice']],
      [2, ['dragon', 'fairy']],
      [0.5, ['fire', 'poison', 'rock']],
      [0, ['electric']],
    ]);
  });

  it('uses the game generation (no Fairy in Gen 1)', () => {
    const all = defenseGroups(['dragon'], rb).flatMap((g) => g.types);
    expect(all).not.toContain('fairy');
  });

  it('prints fractional multipliers as fractions', () => {
    expect(formatMultiplier(0.5)).toBe('×½');
    expect(formatMultiplier(0.25)).toBe('×¼');
    expect(formatMultiplier(4)).toBe('×4');
  });
});

describe('abilityList', () => {
  it('lists abilities with effects, the hidden one flagged', () => {
    const garchomp = fixturePokemon('garchomp');
    const abilities = abilityList(garchomp.abilities, sv);
    expect(abilities.map((a) => [a.name, a.hidden])).toEqual([
      ['Sand Veil', false],
      ['Rough Skin', true],
    ]);
    expect(abilities[0]?.effect).not.toBe('');
  });

  it('is empty when the game has no abilities', () => {
    expect(abilityList({ primary: null, secondary: null, hidden: null }, rb)).toEqual([]);
  });
});

describe('formatting', () => {
  it('formats size in metric units', () => {
    expect(formatHeight(19)).toBe('1.9 m');
    expect(formatWeight(950)).toBe('95.0 kg');
  });

  it('turns a stat tuple into a record', () => {
    expect(statRecord([108, 130, 95, 80, 85, 102])).toEqual({
      hp: 108,
      atk: 130,
      def: 95,
      spa: 80,
      spd: 85,
      spe: 102,
    });
  });
});

describe('poolMoves', () => {
  it('lists every move learnable in the game once, by name, and memoises', () => {
    const moves = poolMoves(sv);
    const names = moves.map((m) => m.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'en')));
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain('Earthquake');
    expect(poolMoves(sv)).toBe(moves);
  });
});

describe('cardData', () => {
  it('numbers from the first enabled dex and labels non-main dexes', () => {
    const gengar = fixturePokemon('gengar');
    expect(cardData(gengar, sv, 'all')).toMatchObject({ dexNumber: 249, dexLabel: null });
    expect(cardData(gengar, sv, ['kitakami'])).toMatchObject({
      dexNumber: 194,
      dexLabel: 'Kitakami',
    });
  });

  it('marks transfer-only Pokémon and falls back to the national number', () => {
    const data = cardData(fixturePokemon('raichu-alola'), sv, 'all');
    expect(data).toMatchObject({ transferOnly: true, dexNumber: 26, dexLabel: null });
    expect(cardLabel(data, true)).toBe(
      'Alolan Raichu, Electric and Psychic, base stat total 485, transfer only, on your team',
    );
  });

  it('resolves typing and stats for the game', () => {
    expect(cardData(fixturePokemon('clefairy'), rb, 'all').types).toEqual(['normal']);
  });
});
