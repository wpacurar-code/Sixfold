import { describe, expect, it } from 'vitest';

import type { StatTuple } from '@/data/schema';
import { fixtureContext, fixturePokemon } from '@/test/fixtures/data';
import { memberOf, svTeam } from '@/test/fixtures/teams';

import { roleOf, teamSummary, type Role } from './summary';

const sv = fixtureContext('scarlet-violet');
const national = fixtureContext('national');

const attacker = (uid: string, moveSlugs: string[]) =>
  memberOf('dondozo', 'national', { uid, moveSlugs });

describe('roleOf', () => {
  it.each<[string, StatTuple, Role]>([
    ['Garchomp', fixturePokemon('garchomp').stats, 'physical-sweeper'],
    ['Gengar', fixturePokemon('gengar').stats, 'special-sweeper'],
    ['Mega Charizard X', fixturePokemon('charizard-mega-x').stats, 'mixed-attacker'],
    ['Dondozo', fixturePokemon('dondozo').stats, 'tank'],
    ['Bronzong', fixturePokemon('bronzong').stats, 'physical-wall'],
    ['special wall', [100, 50, 80, 50, 120, 50], 'special-wall'],
    ['Raichu', fixturePokemon('raichu').stats, 'speedster'],
    ['Scizor', fixturePokemon('scizor').stats, 'physical-sweeper'],
    ['slow special attacker', [60, 50, 60, 120, 60, 50], 'special-sweeper'],
    ['Pichu', fixturePokemon('pichu').stats, 'support'],
  ])('%s → %s', (_name, stats, role) => {
    expect(roleOf(stats)).toBe(role);
  });
});

describe('teamSummary', () => {
  it('summarises a full team', () => {
    const summary = teamSummary(svTeam().members, sv);
    expect(summary.averageBase).toEqual([94, 88, 97, 87, 85, 71]);
    expect(summary.averageBst).toBe(522);
    expect(summary.roles.map((r) => r.role)).toEqual([
      'physical-sweeper',
      'special-sweeper',
      'tank',
      'tank',
      'special-sweeper',
      'tank',
    ]);
    expect(summary.insights).toEqual([
      { tone: 'bad', text: '3 members are weak to Grass' },
      { tone: 'warn', text: 'Nothing hits Normal super-effectively' },
      { tone: 'good', text: 'Strong base stats (avg BST 522)' },
    ]);
  });

  it('is empty for an empty team and ignores unknown pokemon', () => {
    expect(teamSummary([], sv)).toEqual({
      averageBase: [0, 0, 0, 0, 0, 0],
      averageBst: 0,
      roles: [],
      insights: [],
    });
    const ghost = { ...memberOf('garchomp', 'scarlet-violet'), pokemonId: 99999 };
    expect(teamSummary([ghost], sv).insights).toEqual([]);
  });

  it('flags slow, weak and attack-less teams', () => {
    const slow = ['dondozo', 'garganacl', 'snorlax'].map((slug) =>
      memberOf(slug, 'scarlet-violet', { uid: slug, moveSlugs: [] }),
    );
    const texts = teamSummary(slow, sv).insights.map((i) => i.text);
    expect(texts).toContain('No damaging moves yet');
    expect(texts).toContain('Team speed is low (avg base 33)');
    const weak = ['pichu', 'sprigatito'].map((slug) =>
      memberOf(slug, 'scarlet-violet', { uid: slug }),
    );
    expect(teamSummary(weak, sv).insights.map((i) => i.text)).toContain(
      'Low base stats (avg BST 258)',
    );
  });

  it('praises fast teams, full coverage and the absence of shared weaknesses', () => {
    const members = [
      attacker('a', ['close-combat', 'earthquake', 'ice-beam', 'shadow-ball']),
      attacker('b', ['surf', 'sludge-bomb', 'thunderbolt', 'air-slash']),
    ];
    const texts = teamSummary(members, national).insights.map((i) => i.text);
    expect(texts).toContain('Every type is hit super-effectively');
    expect(texts).toContain('No shared weaknesses');
    const fast = ['gengar', 'raichu'].map((slug) =>
      memberOf(slug, 'scarlet-violet', { uid: slug }),
    );
    expect(teamSummary(fast, sv).insights.map((i) => i.text)).toContain(
      'Team speed is high (avg base 110)',
    );
  });

  it.each<[string[], string]>([
    [
      ['close-combat', 'earthquake', 'ice-beam', 'shadow-ball', 'thunderbolt', 'sludge-bomb'],
      'Nothing hits Fighting or Bug super-effectively',
    ],
    [
      ['close-combat', 'earthquake', 'ice-beam', 'shadow-ball', 'thunderbolt'],
      'Nothing hits Fighting, Bug or Fairy super-effectively',
    ],
    [['earthquake'], 'Nothing hits Normal, Water and 11 more types super-effectively'],
  ])('lists uncovered types for %j', (moveSlugs, text) => {
    const members = [attacker('a', moveSlugs.slice(0, 4)), attacker('b', moveSlugs.slice(4))];
    expect(teamSummary(members, national).insights.map((i) => i.text)).toContain(text);
  });

  it('warns about unresisted types and caps insights at six, most severe first', () => {
    const members = ['gastly', 'haunter', 'gengar', 'rotom'].map((slug) =>
      memberOf(slug, 'scarlet-violet', { uid: slug, moveSlugs: [] }),
    );
    const { insights } = teamSummary(members, sv);
    expect(insights.length).toBeLessThanOrEqual(6);
    // Gastly and Haunter have Levitate, Rotom too: Ground is not a shared weakness.
    expect(insights.slice(0, 4).map((i) => i.text)).toEqual([
      '4 members are weak to Ghost',
      '4 members are weak to Dark',
      '3 members are weak to Psychic',
      'No damaging moves yet',
    ]);
    const tones = insights.map((i) => i.tone);
    expect(tones).toEqual(
      tones.toSorted(
        (a, b) => ['bad', 'warn', 'good'].indexOf(a) - ['bad', 'warn', 'good'].indexOf(b),
      ),
    );
    const pair = ['gastly', 'haunter'].map((slug) =>
      memberOf(slug, 'scarlet-violet', { uid: slug }),
    );
    expect(teamSummary(pair, sv).insights).toContainEqual({
      tone: 'warn',
      text: 'No Psychic resist',
    });
    expect(teamSummary([memberOf('pichu', 'scarlet-violet')], sv).insights).toContainEqual({
      tone: 'good',
      text: 'No shared weaknesses',
    });
  });
});
