import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { memberArb } from '@/test/fixtures/arbitraries';
import {
  fixtureContext,
  fixtureDataset,
  fixtureItem,
  fixtureMove,
  type FixtureGameSlug,
} from '@/test/fixtures/data';
import { memberOf, svGarchomp, svTeam } from '@/test/fixtures/teams';

import farfetchd from './__fixtures__/farfetchd.txt?raw';
import flabebe from './__fixtures__/flabebe.txt?raw';
import gen1 from './__fixtures__/gen1-snorlax.txt?raw';
import messy from './__fixtures__/messy.txt?raw';
import mrMime from './__fixtures__/mr-mime.txt?raw';
import nationalForms from './__fixtures__/national-forms.txt?raw';
import nidoran from './__fixtures__/nidoran.txt?raw';
import svGarchompPaste from './__fixtures__/sv-garchomp.txt?raw';
import svTeamPaste from './__fixtures__/sv-team.txt?raw';
import taurosPaldea from './__fixtures__/tauros-paldea.txt?raw';
import unknownSpecies from './__fixtures__/unknown-species.txt?raw';
import { parseShowdown, serializeShowdown, toID, type ParsedMember } from './showdown';

const sv = fixtureContext('scarlet-violet');
const rb = fixtureContext('red-blue');
const national = fixtureContext('national');
const move = (slug: string) => fixtureMove(slug).id;
const withUid = (members: readonly ParsedMember[]) =>
  members.map((m, i) => ({ ...m, uid: `m${i}` }));
const roundTrip = (text: string, game: FixtureGameSlug) => {
  const ctx = fixtureContext(game);
  return serializeShowdown(withUid(parseShowdown(text, ctx).members), ctx.data, ctx);
};

describe('toID', () => {
  it.each([
    ['Mr. Mime', 'mrmime'],
    ['Farfetch’d', 'farfetchd'],
    ["Farfetch'd", 'farfetchd'],
    ['Flabébé', 'flabebe'],
    ['Type: Null', 'typenull'],
    ['Nidoran♀', 'nidoran'],
    ['Tauros-Paldea-Combat', 'taurospaldeacombat'],
    ['U-turn', 'uturn'],
  ])('%s → %s', (text, id) => {
    expect(toID(text)).toBe(id);
  });
});

describe('parseShowdown', () => {
  it('parses a complete set', () => {
    const { members, warnings } = parseShowdown(svGarchompPaste, sv);
    expect(warnings).toEqual([]);
    expect(members).toEqual([
      {
        pokemonId: 445,
        nickname: 'Chompy',
        level: 50,
        gender: 'F',
        shiny: true,
        abilityId: 24,
        itemId: fixtureItem('choice-scarf').id,
        nature: 'jolly',
        evs: [4, 252, 0, 0, 0, 252],
        ivs: [31, 31, 31, 0, 31, 31],
        moves: [move('earthquake'), move('dragon-claw'), move('stone-edge'), move('swords-dance')],
        teraType: 'steel',
        battleFormId: null,
      },
    ]);
  });

  it('tolerates CRLF line endings and team headers', () => {
    expect(parseShowdown(svGarchompPaste.replace(/\n/g, '\r\n'), sv)).toEqual(
      parseShowdown(svGarchompPaste, sv),
    );
    const { members, warnings } = parseShowdown(svTeamPaste, sv);
    expect(warnings).toEqual([]);
    expect(members.map((m) => m.pokemonId)).toEqual([445, 94, 934, 10009]);
  });

  it.each<[string, string, FixtureGameSlug, [number, string | null, 'M' | 'F' | null][]]>([
    ['Mr. Mime', mrMime, 'sword-shield', [[122, null, null]]],
    [
      'Farfetch’d (curly and straight apostrophes)',
      farfetchd,
      'sword-shield',
      [
        [83, null, null],
        [83, 'Leek Lord', 'M'],
      ],
    ],
    [
      'Flabébé (with and without accents)',
      flabebe,
      'scarlet-violet',
      [
        [669, null, 'F'],
        [669, 'Flower', null],
      ],
    ],
    [
      'Nidoran-F / Nidoran♀',
      nidoran,
      'red-blue',
      [
        [29, null, null],
        [29, 'Nina', 'F'],
      ],
    ],
    ['Tauros-Paldea-Combat', taurosPaldea, 'scarlet-violet', [[10250, 'Bull', 'M']]],
  ])('resolves tricky species names: %s', (_name, text, game, expected) => {
    const { members, warnings } = parseShowdown(text, fixtureContext(game));
    expect(warnings).toEqual([]);
    expect(members.map((m) => [m.pokemonId, m.nickname, m.gender])).toEqual(expected);
  });

  it('skips unknown species with a warning, without throwing', () => {
    const { members, warnings } = parseShowdown(unknownSpecies, sv);
    expect(members.map((m) => m.pokemonId)).toEqual([445]);
    expect(warnings).toEqual([
      'Unknown Pokémon "Urshifu-Rapid-Strike" — set skipped.',
      'Unknown Pokémon "Indeedee-F" — set skipped.',
      'Unknown Pokémon "Type: Null" — set skipped.',
      'Unknown Pokémon "Necrozma-Dusk-Mane" — set skipped.',
    ]);
  });

  it('maps Mega Stones, Mega species names and Gigantamax to battle forms', () => {
    const { members, warnings } = parseShowdown(nationalForms, national);
    expect(warnings).toEqual([]);
    expect(members.map((m) => [m.pokemonId, m.battleFormId])).toEqual([
      [6, 10034],
      [6, 10035],
      [6, 10196],
    ]);
    // Without Mega Evolution in the game, the stone alone does not imply the form.
    expect(parseShowdown(nationalForms, sv).members[0]?.battleFormId).toBeNull();
    expect(parseShowdown('Garchomp\nGigantamax: Yes', sv).warnings).toEqual([
      'Garchomp: has no Gigantamax form.',
    ]);
    expect(
      parseShowdown('Charizard\nGigantamax: No', national).members[0]?.battleFormId,
    ).toBeNull();
  });

  it('uses Gen 1/2 defaults and converts IVs to DVs', () => {
    const { members, warnings } = parseShowdown(gen1, rb);
    expect(warnings).toEqual([]);
    expect(members[0]).toMatchObject({
      level: 100,
      abilityId: null,
      evs: [252, 252, 252, 252, 252, 252],
      ivs: [15, 14, 15, 15, 15, 15],
    });
    expect(members[1]?.evs).toEqual([252, 252, 252, 252, 252, 252]);
  });

  it('reports every unrecognised line and keeps going', () => {
    const { members, warnings } = parseShowdown(messy, sv);
    expect(members).toHaveLength(1);
    expect(members[0]).toMatchObject({
      pokemonId: 445,
      itemId: null,
      abilityId: null,
      level: 100,
      teraType: null,
      nature: null,
      evs: [0, 252, 0, 0, 0, 0],
      ivs: [30, 31, 31, 31, 31, 31],
      moves: [move('earthquake'), move('hidden-power'), move('hidden-power'), move('dragon-claw')],
    });
    expect(warnings).toEqual([
      'Garchomp: unknown item "Mystery Orb".',
      'Garchomp: unknown ability "Totally Real".',
      'Garchomp: invalid level "150".',
      'Garchomp: unknown Tera type "Shiny".',
      'Garchomp: invalid EVs "lots Spe".',
      'Garchomp: invalid EVs "4 Foo".',
      'Garchomp: unknown nature "Grumpy".',
      'Garchomp: ignored line "Favourite Food: Berries".',
      'Garchomp: unknown move "Not A Move".',
      'Garchomp: more than four moves; "Stone Edge" ignored.',
      'Garchomp: more than four moves; "Swords Dance" ignored.',
    ]);
  });

  it('handles small edge cases', () => {
    expect(parseShowdown('', sv)).toEqual({ members: [], warnings: [] });
    expect(parseShowdown('Garchomp\nAbility: No Ability', sv)).toMatchObject({
      warnings: [],
      members: [{ abilityId: null }],
    });
    expect(parseShowdown('Garchomp (Bob)', sv).warnings).toEqual([
      'Unknown Pokémon "Bob" — set skipped.',
    ]);
    expect(parseShowdown('Bob (Jr) (Garchomp)', sv).members[0]?.nickname).toBe('Bob (Jr)');
    expect(parseShowdown('Mr. Mime (M)', fixtureContext('sword-shield')).members[0]?.gender).toBe(
      'M',
    );
    const long = parseShowdown(`${'x'.repeat(30)} (Garchomp)`, sv);
    expect(long.members[0]?.nickname).toBe('x'.repeat(24));
    expect(long.warnings).toEqual(['Garchomp: nickname shortened to 24 characters.']);
    expect(parseShowdown('Garchomp\nShiny: No', sv).members[0]?.shiny).toBe(false);
    expect(parseShowdown('Garchomp\nIVs: x Atk / 0 Spe', sv)).toMatchObject({
      members: [{ ivs: [31, 31, 31, 31, 31, 0] }],
      warnings: ['Garchomp: invalid IVs "x Atk".'],
    });
  });

  it('also matches moves, items and abilities by slug', () => {
    const { members, warnings } = parseShowdown(
      'raichu-alola @ choice-scarf\nAbility: surge-surfer\n- thunder-punch\n- u-turn',
      sv,
    );
    expect(warnings).toEqual([]);
    expect(members[0]).toMatchObject({
      pokemonId: 10100,
      itemId: fixtureItem('choice-scarf').id,
      abilityId: 207,
      moves: [move('thunder-punch'), move('u-turn'), null, null],
    });
  });

  it('imports at most six Pokémon', () => {
    const text = Array.from({ length: 7 }, () => 'Garchomp').join('\n\n');
    const { members, warnings } = parseShowdown(text, sv);
    expect(members).toHaveLength(6);
    expect(warnings).toEqual(['Only the first 6 Pokémon were imported.']);
  });

  it('never throws on arbitrary input', () => {
    const line = fc.oneof(
      fc.string(),
      fc.constantFrom(
        'Garchomp',
        'Ability: Levitate',
        'EVs: 252 Atk',
        'IVs: 0 Spe',
        '- Earthquake',
        '',
        '===',
      ),
    );
    fc.assert(
      fc.property(fc.array(line, { maxLength: 30 }), (lines) => {
        expect(() => parseShowdown(lines.join('\n'), sv)).not.toThrow();
      }),
    );
  });
});

describe('serializeShowdown', () => {
  it('emits the canonical format', () => {
    expect(roundTrip(svGarchompPaste, 'scarlet-violet')).toBe(svGarchompPaste);
    expect(roundTrip(svTeamPaste, 'scarlet-violet')).toBe(svTeamPaste.replace(/^===.*\n\n/, ''));
    expect(roundTrip(mrMime, 'sword-shield')).toBe(mrMime);
    expect(roundTrip(taurosPaldea, 'scarlet-violet')).toBe(taurosPaldea);
  });

  it('omits defaults', () => {
    const plain = {
      ...memberOf('garchomp', 'scarlet-violet'),
      level: 100,
      abilityId: null,
      teraType: null,
      moves: [null, null, null, null] as const,
    };
    expect(
      serializeShowdown([{ ...plain, moves: [null, null, null, null] }], fixtureDataset, sv),
    ).toBe('Garchomp\n');
    expect(
      serializeShowdown(
        [{ ...plain, moves: [null, null, null, null], nickname: 'Garchomp' }],
        fixtureDataset,
      ),
    ).toBe('Garchomp\n');
  });

  it('writes Gen 1/2 spreads on the Showdown scale', () => {
    const snorlax = memberOf('snorlax', 'red-blue', {
      evs: [0, 0, 0, 0, 0, 0],
      ivs: [15, 14, 15, 15, 15, 15],
      moveSlugs: ['rest'],
    });
    expect(serializeShowdown([snorlax], fixtureDataset, rb)).toBe(
      'Snorlax\nEVs: 0 HP\nIVs: 28 Atk\n- Rest\n',
    );
    expect(
      parseShowdown(serializeShowdown([snorlax], fixtureDataset, rb), rb).members[0],
    ).toMatchObject({
      evs: snorlax.evs,
      ivs: snorlax.ivs,
    });
    expect(roundTrip(gen1, 'red-blue')).toBe(
      'Snorlax\nIVs: 28 Atk\n- Body Slam\n- Earthquake\n- Rest\n- Ice Beam\n\nGengar\n- Night Shade\n- Hypnosis\n',
    );
  });

  it('writes Gigantamax and implies Megas through the stone', () => {
    expect(roundTrip(nationalForms, 'national')).toBe(
      'Charizard @ Charizardite X\nAbility: Blaze\n- Flare Blitz\n- Dragon Claw\n\n' +
        'Charizard @ Charizardite Y\nAbility: Drought\n- Flamethrower\n- Air Slash\n\n' +
        'Charizard\nAbility: Solar Power\nGigantamax: Yes\n- Flamethrower\n',
    );
  });

  it('skips unknown pokemon, moves, items and abilities', () => {
    const odd = {
      ...svGarchomp(),
      itemId: 99999,
      abilityId: 99999,
      moves: [99999, null, move('earthquake'), null] as [number, null, number, null],
    };
    expect(serializeShowdown([odd], fixtureDataset, sv)).toBe(
      'Chompy (Garchomp) (F)\nLevel: 50\nTera Type: Steel\nEVs: 4 HP / 252 Atk / 252 Spe\nJolly Nature\n- Earthquake\n',
    );
    expect(serializeShowdown([{ ...odd, pokemonId: 99999 }], fixtureDataset)).toBe('');
  });

  it('round-trips arbitrary members (serialize → parse → serialize is stable)', () => {
    for (const game of ['scarlet-violet', 'sword-shield', 'red-blue', 'national'] as const) {
      const ctx = fixtureContext(game);
      fc.assert(
        fc.property(fc.array(memberArb(game), { minLength: 1, maxLength: 6 }), (members) => {
          const text = serializeShowdown(members, ctx.data, ctx);
          const parsed = parseShowdown(text, ctx);
          expect(parsed.warnings).toEqual([]);
          expect(serializeShowdown(withUid(parsed.members), ctx.data, ctx)).toBe(text);
        }),
        { numRuns: 60 },
      );
    }
  });

  it('round-trips the fixture team member by member', () => {
    const members = svTeam().members;
    const parsed = parseShowdown(serializeShowdown(members, fixtureDataset, sv), sv).members;
    expect(parsed).toEqual(members.map(({ uid: _uid, ...rest }) => rest));
  });
});
