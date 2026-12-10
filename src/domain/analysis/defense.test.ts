import { describe, expect, it } from 'vitest';

import type { TypeSlug } from '@/data/schema';
import { fixtureAbility, fixtureContext } from '@/test/fixtures/data';
import { memberOf, rbTeam, svTeam } from '@/test/fixtures/teams';

import { defenderOf, defensiveProfile, type DefensiveProfile } from './defense';

const sv = fixtureContext('scarlet-violet');
const national = fixtureContext('national');
const row = (profile: DefensiveProfile, type: TypeSlug) =>
  profile.rows.find((r) => r.attacker === type);

describe('defensiveProfile', () => {
  it('has one row per type of the generation', () => {
    expect(defensiveProfile(svTeam().members, sv).rows).toHaveLength(18);
    expect(defensiveProfile(rbTeam().members, fixtureContext('red-blue')).rows).toHaveLength(15);
  });

  it('computes multipliers per member, with abilities', () => {
    // garchomp, gengar, garganacl, dondozo, rotom-wash (Levitate), clefable
    const profile = defensiveProfile(svTeam().members, sv);
    expect(row(profile, 'ice')).toEqual({
      attacker: 'ice',
      perMember: [4, 1, 1, 0.5, 0.5, 1],
      weak: 1,
      resist: 2,
      immune: 0,
    });
    expect(row(profile, 'ground')).toEqual({
      attacker: 'ground',
      perMember: [1, 2, 2, 1, 0, 1],
      weak: 2,
      resist: 0,
      immune: 1,
    });
    // Garganacl's Purifying Salt halves Ghost.
    expect(row(profile, 'ghost')?.perMember).toEqual([1, 2, 0.5, 1, 1, 1]);
    expect(row(profile, 'grass')).toMatchObject({ weak: 3, resist: 1, immune: 0 });
    expect(profile.sharedWeaknesses).toEqual(['grass']);
  });

  it('reports shared weaknesses (≥ threshold weak, more weak than resist + immune)', () => {
    const members = [
      memberOf('gengar', 'scarlet-violet', { uid: 'a' }),
      memberOf('garganacl', 'scarlet-violet', { uid: 'b' }),
      memberOf('magnemite', 'scarlet-violet', { uid: 'c' }),
      memberOf('rotom-wash', 'scarlet-violet', { uid: 'd' }),
    ];
    const profile = defensiveProfile(members, sv);
    expect(row(profile, 'ground')).toMatchObject({ perMember: [2, 2, 4, 0], weak: 3, immune: 1 });
    expect(profile.sharedWeaknesses).toContain('ground');
    expect(defensiveProfile(members, sv, { threshold: 4 }).sharedWeaknesses).toEqual([]);
    expect(defensiveProfile(members.slice(0, 2), sv, { threshold: 2 }).sharedWeaknesses).toContain(
      'ground',
    );
  });

  it('uses battle forms, whose Mega ability replaces the base one', () => {
    const flashFire = fixtureAbility('flash-fire').id;
    const base = memberOf('charizard', 'national', { abilityId: flashFire });
    const megaX = { ...base, battleFormId: 10034, itemId: 660 };
    const gmax = { ...base, battleFormId: 10196 };
    const profile = defensiveProfile([base, megaX, gmax], national);
    expect(row(profile, 'fire')?.perMember).toEqual([0, 0.25, 0]);
    expect(row(profile, 'ground')?.perMember).toEqual([0, 2, 0]);
    expect(row(profile, 'rock')?.perMember).toEqual([4, 2, 4]);
  });

  it('treats unknown pokemon as neutral', () => {
    const ghost = { ...memberOf('garchomp', 'scarlet-violet'), pokemonId: 99999 };
    expect(defenderOf(ghost, sv)).toBeNull();
    expect(row(defensiveProfile([ghost], sv), 'ice')).toMatchObject({ perMember: [1], weak: 0 });
  });

  it('handles an empty team', () => {
    const profile = defensiveProfile([], sv);
    expect(profile.rows.every((r) => r.perMember.length === 0 && r.weak === 0)).toBe(true);
    expect(profile.sharedWeaknesses).toEqual([]);
  });
});
