import { describe, expect, it } from 'vitest';

import { speedTiers } from '@/features/analysis/model';
import { fixtureContext, fixturePokemon } from '@/test/fixtures/data';
import { memberOf, rbTeam, svGarchomp, svTeam } from '@/test/fixtures/teams';

import { cardMember, cardSummary } from './model';

const sv = fixtureContext('scarlet-violet');

describe('cardMember', () => {
  it('resolves names, item, ability, nature, moves and final stats', () => {
    const card = cardMember(svGarchomp(), sv);
    expect(card).toMatchObject({
      name: 'Chompy',
      species: 'Garchomp',
      dexNumber: 445,
      types: ['dragon', 'ground'],
      teraType: 'steel',
      item: { name: 'Choice Scarf', slug: 'choice-scarf' },
      nature: { name: 'Jolly', plus: 'spe', minus: 'spa' },
      level: 50,
      formLabel: null,
    });
    expect(card?.moves.map((m) => m.name)).toEqual([
      'Earthquake',
      'Dragon Claw',
      'Stone Edge',
      'Swords Dance',
    ]);
    expect(card?.moves[3]?.category).toBe('status');
    // 252 Spe Jolly Garchomp at level 50.
    expect(card?.stats[5]).toBe(169);
  });

  it('hides fields the game does not have', () => {
    const [snorlax] = rbTeam().members;
    const card = cardMember(snorlax!, fixtureContext('red-blue'));
    expect(card).toMatchObject({ ability: null, item: null, nature: null, teraType: null });
    expect(card?.species).toBeNull();
  });

  it('shows a legal Gigantamax form', () => {
    const ctx = fixtureContext('sword-shield');
    const gmax = fixturePokemon('charizard-gmax');
    const card = cardMember(memberOf('charizard', 'sword-shield', { battleFormId: gmax.id }), ctx);
    expect(card).toMatchObject({ artworkId: gmax.id, formLabel: 'Gigantamax' });
  });
});

describe('cardSummary', () => {
  it('lists the shared weakness and coverage per type', () => {
    const summary = cardSummary(svTeam().members, sv);
    expect(summary.weaknesses).toEqual([{ type: 'grass', weak: 3 }]);
    expect(summary.coverage).toHaveLength(18);
    expect(summary.covered).toBe(summary.coverage.filter((c) => c.best >= 2).length);
  });
});

describe('speedTiers', () => {
  it('orders members by base speed, ignoring level, nature and spread', () => {
    const team = svTeam().members.map((m) => ({ ...m, level: 1 }));
    const tiers = speedTiers(team, sv);
    expect(tiers[0]).toMatchObject({ name: 'Gengar', speed: 110 });
    expect(tiers[1]).toMatchObject({ name: 'Chompy', speed: 102 });
    const speeds = tiers.map((t) => t.speed);
    expect(speeds).toEqual(speeds.toSorted((a, b) => b - a));
  });
});
