/**
 * Showdown import/export against the committed data (`public/data`): the review scenarios for
 * merged sets, Hidden Power types and Gen 1/2 DVs.
 */
import { beforeAll, describe, expect, it } from 'vitest';

import { offensiveCoverage } from '@/domain/analysis/offense';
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

  it('keeps the Hidden Power type for analysis and export (Sun & Moon)', () => {
    const text = 'Magnezone\nAbility: Magnet Pull\n- Thunderbolt\n- Hidden Power [Fire]';
    const [member] = parseShowdown(text, sunMoon).members;
    expect(member?.ivs).toEqual([31, 30, 31, 30, 31, 30]);
    const team = member ? [{ ...member, uid: 'm0' }] : [];
    const steel = offensiveCoverage(team, sunMoon).cells.find((c) => c.defender === 'steel');
    expect(steel?.by).toEqual([
      { memberUid: 'm0', moveId: realMoveId(sunMoon.data, 'hidden-power') },
    ]);
    expect(serializeShowdown(team, sunMoon.data, sunMoon)).toContain('- Hidden Power [Fire]');
  });

  it('moves a Scarlet & Violet member to Gold & Silver without DV errors', () => {
    const snorlax = realPokemon(sv.data, 'snorlax').id;
    const member = normalizeMemberForGame(createMember(snorlax, 'm0', sv), goldSilver);
    expect(member.ivs).toEqual([15, 15, 15, 15, 15, 15]);
    expect(validateMember(member, goldSilver).filter((i) => i.field === 'ivs')).toEqual([]);
  });
});
