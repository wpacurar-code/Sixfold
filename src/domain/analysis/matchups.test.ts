import { describe, expect, it } from 'vitest';

import type { TypeSlug } from '@/data/schema';
import type { GameContext } from '@/domain/context';
import { fixtureAbility, fixtureContext } from '@/test/fixtures/data';

import { DEFENSIVE_ABILITY_SLUGS, defenseMultiplier } from './matchups';

const sv = fixtureContext('scarlet-violet');
const atGen = (generation: number): GameContext => ({ ...sv, game: { ...sv.game, generation } });

describe('defenseMultiplier', () => {
  it.each<[string, TypeSlug, TypeSlug[], number]>([
    ['levitate', 'ground', ['electric', 'water'], 0],
    ['earth-eater', 'ground', ['steel'], 0],
    ['flash-fire', 'fire', ['grass'], 0],
    ['well-baked-body', 'fire', ['fairy'], 0],
    ['water-absorb', 'water', ['rock'], 0],
    ['storm-drain', 'water', ['rock'], 0],
    ['volt-absorb', 'electric', ['water'], 0],
    ['lightning-rod', 'electric', ['water'], 0],
    ['motor-drive', 'electric', ['water'], 0],
    ['sap-sipper', 'grass', ['water'], 0],
    ['dry-skin', 'water', ['normal'], 0],
    ['dry-skin', 'fire', ['normal'], 1.25],
    ['dry-skin', 'fire', ['grass'], 2.5],
    ['thick-fat', 'fire', ['normal'], 0.5],
    ['thick-fat', 'ice', ['dragon', 'ground'], 2],
    ['heatproof', 'fire', ['steel', 'psychic'], 1],
    ['purifying-salt', 'ghost', ['rock'], 0.5],
    ['sturdy', 'water', ['rock'], 2],
  ])('%s: %s vs %j = %d', (ability, attacker, types, expected) => {
    expect(defenseMultiplier(attacker, types, fixtureAbility(ability).id, sv)).toBe(expected);
  });

  it.each<[TypeSlug, number]>([
    ['normal', 0],
    ['fighting', 0],
    ['grass', 0],
    ['water', 0],
    ['fire', 2],
    ['flying', 2],
    ['rock', 2],
    ['ghost', 2],
    ['dark', 2],
  ])('Wonder Guard: %s vs Shedinja = %d', (attacker, expected) => {
    expect(
      defenseMultiplier(attacker, ['bug', 'ghost'], fixtureAbility('wonder-guard').id, sv),
    ).toBe(expected);
  });

  it('only grants Lightning Rod / Storm Drain immunity from Gen 5', () => {
    expect(
      defenseMultiplier('electric', ['water'], fixtureAbility('lightning-rod').id, atGen(4)),
    ).toBe(2);
    expect(defenseMultiplier('water', ['rock'], fixtureAbility('storm-drain').id, atGen(4))).toBe(
      2,
    );
  });

  it('ignores abilities in games without them and unknown ability ids', () => {
    const rb = fixtureContext('red-blue');
    expect(
      defenseMultiplier('ground', ['ghost', 'poison'], fixtureAbility('levitate').id, rb),
    ).toBe(2);
    expect(defenseMultiplier('ground', ['ghost', 'poison'], 99999, sv)).toBe(2);
    expect(defenseMultiplier('ground', ['ghost', 'poison'], null, sv)).toBe(2);
  });

  it('exposes the supported ability slugs', () => {
    expect(DEFENSIVE_ABILITY_SLUGS).toContain('wonder-guard');
    expect(DEFENSIVE_ABILITY_SLUGS).toHaveLength(15);
  });
});
