/**
 * Showdown import/export against the committed data (`public/data`): the review scenarios for
 * merged sets, Hidden Power types and Gen 1/2 DVs.
 */
import { beforeAll, describe, expect, it } from 'vitest';

import type { GameContext } from '@/domain/context';
import { createMember, normalizeMemberForGame } from '@/domain/team/factory';
import { validateMember } from '@/domain/team/validate';
import { realContext, realMoveId, realPokemon } from '@/test/fixtures/real-data';

import { parseShowdown, serializeShowdown } from './showdown';

let sv: GameContext;
let sunMoon: GameContext;
let goldSilver: GameContext;
beforeAll(async () => {
  [sv, sunMoon, goldSilver] = await Promise.all([
    realContext('scarlet-violet'),
    realContext('sun-moon'),
    realContext('gold-silver'),
  ]);
});

describe('parseShowdown on the committed data', () => {
  it('splits sets pasted without a blank line between them', () => {
    const { members, warnings } = parseShowdown(
      [
        'Garchomp @ Choice Scarf',
        'Ability: Rough Skin',
        'Jolly Nature',
        '- Dragon Claw',
        '- Earthquake',
        'Dragonite @ Choice Band',
        'Ability: Multiscale',
        'Adamant Nature',
        '- Extreme Speed',
      ].join('\n'),
      sv,
    );
    expect(warnings).toEqual([]);
    expect(members.map((m) => sv.data.pokemon.get(m.pokemonId)?.slug)).toEqual([
      'garchomp',
      'dragonite',
    ]);
    expect(members[1]).toMatchObject({
      nature: 'adamant',
      moves: [realMoveId(sv.data, 'extreme-speed'), null, null, null],
    });
  });

  it('gives each Calyrex rider its own As One', () => {
    for (const slug of ['calyrex-ice', 'calyrex-shadow']) {
      const rider = createMember(realPokemon(sv.data, slug).id, 'm0', sv);
      const [parsed] = parseShowdown(serializeShowdown([rider], sv.data, sv), sv).members;
      expect(parsed?.abilityId).toBe(rider.abilityId);
    }
  });

  it('keeps the Hidden Power type on export (Sun & Moon)', () => {
    const text = 'Magnezone\nAbility: Magnet Pull\n- Thunderbolt\n- Hidden Power [Fire]';
    const [member] = parseShowdown(text, sunMoon).members;
    expect(member?.ivs).toEqual([31, 30, 31, 30, 31, 30]);
    const team = member ? [{ ...member, uid: 'm0' }] : [];
    expect(serializeShowdown(team, sunMoon.data, sunMoon)).toContain('- Hidden Power [Fire]');
  });

  it('moves a Scarlet & Violet member to Gold & Silver without DV errors', () => {
    const snorlax = realPokemon(sv.data, 'snorlax').id;
    const member = normalizeMemberForGame(createMember(snorlax, 'm0', sv), goldSilver);
    expect(member.ivs).toEqual([15, 15, 15, 15, 15, 15]);
    expect(validateMember(member, goldSilver).filter((i) => i.field === 'ivs')).toEqual([]);
  });
});
