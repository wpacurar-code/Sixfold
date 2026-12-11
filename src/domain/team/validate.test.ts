import { describe, expect, it } from 'vitest';

import type { GameContext } from '@/domain/context';
import { fixtureContext, fixtureItem, fixtureMove } from '@/test/fixtures/data';
import { memberOf, rbTeam, svGarchomp, svTeam, teamOf } from '@/test/fixtures/teams';

import type { TeamMember } from './model';
import { validateMember, validateTeam, type Issue } from './validate';

const sv = fixtureContext('scarlet-violet');
const rb = fixtureContext('red-blue');
const swsh = fixtureContext('sword-shield');
const national = fixtureContext('national');

const codes = (issues: readonly Issue[]) => issues.map((i) => i.code);
const issue = (member: TeamMember, ctx: GameContext, code: string) =>
  validateMember(member, ctx).find((i) => i.code === code);

/** Scarlet & Violet's features with the simplified stat system (Legends-style). */
const simplified: GameContext = {
  ...sv,
  game: {
    ...sv.game,
    name: 'Legends',
    features: { ...sv.game.features, statSystem: 'simplified' },
  },
};

describe('validateMember', () => {
  it('accepts legal members', () => {
    expect(validateMember(svGarchomp(), sv)).toEqual([]);
    for (const member of [...svTeam().members]) expect(validateMember(member, sv)).toEqual([]);
    for (const member of [...rbTeam().members]) expect(validateMember(member, rb)).toEqual([]);
  });

  it('rejects unknown and battle-only pokemon outright', () => {
    expect(validateMember({ ...svGarchomp(), pokemonId: 99999 }, sv)).toEqual([
      {
        field: 'pokemon',
        code: 'pokemon-unknown',
        message: 'Unknown Pokémon (#99999).',
        severity: 'error',
      },
    ]);
    expect(codes(validateMember({ ...svGarchomp(), pokemonId: 10034 }, national))).toEqual([
      'pokemon-unknown',
    ]);
  });

  it('flags Pokémon outside the game pool', () => {
    const shedinja = memberOf('shedinja', 'sword-shield');
    expect(issue(shedinja, sv, 'pokemon-not-in-pool')?.message).toBe(
      "Shedinja isn't available in Scarlet & Violet.",
    );
  });

  it.each([0, 101, 2.5])('flags level %d', (level) => {
    expect(issue(svGarchomp({ level }), sv, 'level-out-of-range')).toMatchObject({
      field: 'level',
      severity: 'error',
    });
  });

  describe('ability', () => {
    it('must be one of the resolved slots', () => {
      expect(issue(svGarchomp({ abilityId: 26 }), sv, 'ability-not-available')?.message).toBe(
        "Garchomp can't have Levitate in Scarlet & Violet.",
      );
      expect(
        issue(svGarchomp({ abilityId: 9999 }), sv, 'ability-not-available')?.message,
      ).toContain('that ability');
      expect(validateMember(svGarchomp({ abilityId: 24 }), sv)).toEqual([]);
      expect(validateMember(svGarchomp({ abilityId: null }), sv)).toEqual([]);
    });

    it('respects ability history', () => {
      const gengar = memberOf('gengar', 'sword-shield', { abilityId: 26 });
      expect(codes(validateMember(gengar, swsh))).toContain('ability-not-available');
    });

    it('is unsupported in games without abilities', () => {
      const snorlax = memberOf('snorlax', 'red-blue', { abilityId: 47 });
      expect(issue(snorlax, rb, 'ability-unsupported')?.message).toBe(
        'Red & Blue has no abilities.',
      );
    });
  });

  describe('item', () => {
    it('must be available in the game', () => {
      expect(
        issue(svGarchomp({ itemSlug: 'charizardite-x' }), sv, 'item-not-available')?.message,
      ).toBe("Charizardite X isn't available in Scarlet & Violet.");
      expect(issue(svGarchomp({ itemId: 9999 }), sv, 'item-not-available')?.message).toContain(
        'That item',
      );
    });

    it('is unsupported without held items', () => {
      const snorlax = memberOf('snorlax', 'red-blue', { itemId: fixtureItem('leftovers').id });
      expect(issue(snorlax, rb, 'item-unsupported')?.message).toBe('Red & Blue has no held items.');
    });
  });

  it('flags natures in games without them', () => {
    expect(
      issue(memberOf('snorlax', 'red-blue', { nature: 'adamant' }), rb, 'nature-unsupported'),
    ).toBeDefined();
  });

  describe('EVs', () => {
    it('caps each stat and the total in modern games', () => {
      const over = validateMember(svGarchomp({ evs: [0, 253, 0, 0, 0, 252] }), sv);
      expect(over.find((i) => i.code === 'ev-per-stat-exceeded')).toMatchObject({
        index: 1,
        message: "Atk EVs can't exceed 252.",
      });
      expect(codes(over)).not.toContain('ev-total-exceeded');
      const total = issue(svGarchomp({ evs: [252, 252, 252, 0, 0, 0] }), sv, 'ev-total-exceeded');
      expect(total?.message).toBe('EVs total 756; the limit is 510.');
    });

    it('has no total cap in Gen 1/2', () => {
      const maxed = memberOf('snorlax', 'red-blue', { evs: [252, 252, 252, 252, 252, 252] });
      expect(codes(validateMember(maxed, rb))).toEqual(['empty-move-slots']);
      const over = issue(
        memberOf('snorlax', 'red-blue', { evs: [252, 252, 252, 252, 252, 300] }),
        rb,
        'ev-per-stat-exceeded',
      );
      expect(over).toMatchObject({ index: 5, message: "Spe EVs can't exceed 252." });
    });

    it('warns that spreads are ignored in simplified games', () => {
      const issues = validateMember(
        svGarchomp({ evs: [4, 0, 0, 0, 0, 0], ivs: [0, 31, 31, 31, 31, 31] }),
        simplified,
      );
      expect(issues.filter((i) => i.severity === 'warning').map((i) => i.code)).toEqual([
        'evs-ignored',
        'ivs-ignored',
      ]);
      expect(validateMember(svGarchomp({ evs: [0, 0, 0, 0, 0, 0] }), simplified)).toEqual([]);
    });
  });

  describe('IVs', () => {
    it('range 0–31 in modern games', () => {
      expect(
        issue(svGarchomp({ ivs: [31, 31, 32, 31, 31, 31] }), sv, 'iv-out-of-range'),
      ).toMatchObject({
        index: 2,
        message: 'Def IV must be between 0 and 31.',
      });
    });

    it('range 0–15 (DVs) in Gen 1/2', () => {
      expect(
        issue(
          memberOf('snorlax', 'red-blue', { ivs: [15, 16, 15, 15, 15, 15] }),
          rb,
          'iv-out-of-range',
        )?.message,
      ).toBe('Atk DV must be between 0 and 15.');
    });

    it('ignores the derived HP and Sp. Def DVs in Gen 1/2 (read-only in the editor)', () => {
      // An SV member (IVs 31) moved to a Gen 1/2 game: only the editable DVs are reported.
      const issues = validateMember(
        memberOf('snorlax', 'red-blue', { ivs: [31, 31, 31, 31, 31, 31] }),
        rb,
      ).filter((i) => i.code === 'iv-out-of-range');
      expect(issues.map((i) => i.index)).toEqual([1, 2, 3, 5]);
      expect(
        codes(
          validateMember(memberOf('snorlax', 'red-blue', { ivs: [31, 15, 15, 15, 31, 15] }), rb),
        ),
      ).not.toContain('iv-out-of-range');
    });
  });

  describe('moves', () => {
    it('must be learnable', () => {
      const result = issue(
        svGarchomp({ moveSlugs: ['earthquake', 'spore', 'dragon-claw', 'protect'] }),
        sv,
        'move-not-learnable',
      );
      expect(result).toMatchObject({
        index: 1,
        message: "Garchomp can't learn Spore in Scarlet & Violet.",
      });
    });

    it('must be distinct and known', () => {
      const dupe = svGarchomp({
        moveSlugs: ['earthquake', 'earthquake', 'dragon-claw', 'protect'],
      });
      expect(issue(dupe, sv, 'move-duplicate')).toMatchObject({
        index: 1,
        message: 'Earthquake is already in another slot.',
      });
      const unknown = { ...svGarchomp(), moves: [99999, null, null, null] as TeamMember['moves'] };
      expect(issue(unknown, sv, 'move-unknown')).toMatchObject({
        index: 0,
        message: 'Unknown move in slot 1.',
      });
    });

    it('warns about empty slots and missing attacks', () => {
      const statusOnly = svGarchomp({ moveSlugs: ['swords-dance', 'protect', 'stealth-rock'] });
      expect(validateMember(statusOnly, sv).map((i) => [i.code, i.severity, i.message])).toEqual([
        ['no-damaging-moves', 'warning', 'Garchomp has no damaging moves.'],
        ['empty-move-slots', 'warning', 'Garchomp has 1 empty move slot.'],
      ]);
      const empty = svGarchomp({ moveSlugs: [] });
      expect(validateMember(empty, sv).map((i) => i.message)).toEqual([
        'Garchomp has 4 empty move slots.',
      ]);
    });

    it('uses inherited moves and pre-split categories', () => {
      const gengar = memberOf('gengar', 'red-blue', {
        moveSlugs: ['night-shade', 'hypnosis', 'psychic', 'confuse-ray'],
      });
      expect(validateMember(gengar, rb)).toEqual([]);
      const raichu = memberOf('raichu', 'red-blue', {
        moveSlugs: ['thunderbolt', 'quick-attack', 'thunder-wave', 'body-slam'],
      });
      expect(validateMember(raichu, rb)).toEqual([]);
      const bite = memberOf('nidoran-f', 'red-blue', { moveSlugs: [fixtureMove('bite').slug] });
      expect(codes(validateMember(bite, rb))).toEqual(['empty-move-slots']);
    });
  });

  it('flags tera types in games without Terastallization', () => {
    const chomp = memberOf('garchomp', 'sword-shield', { teraType: 'fire' });
    expect(issue(chomp, swsh, 'tera-unsupported')?.message).toBe(
      'Sword & Shield has no Terastallization.',
    );
  });

  describe('battle forms', () => {
    const charizard = (
      game: 'national' | 'scarlet-violet' | 'sword-shield' | 'red-blue',
      spec = {},
    ) =>
      memberOf('charizard', game, {
        moveSlugs: ['flamethrower', 'air-slash', 'slash', 'flare-blitz'],
        ...spec,
      });

    it('accepts a legal Mega with its stone, and Gigantamax where Dynamax exists', () => {
      expect(
        validateMember(
          charizard('national', { battleFormId: 10034, itemSlug: 'charizardite-x' }),
          national,
        ),
      ).toEqual([]);
      expect(validateMember(charizard('sword-shield', { battleFormId: 10196 }), swsh)).toEqual([]);
    });

    it('requires the stone', () => {
      const result = issue(
        charizard('national', { battleFormId: 10034, itemSlug: 'charizardite-y' }),
        national,
        'battle-form-requires-item',
      );
      expect(result?.message).toBe('Mega Charizard X requires Charizardite X.');
    });

    it('requires the mechanic to exist in the game', () => {
      expect(
        issue(charizard('scarlet-violet', { battleFormId: 10034 }), sv, 'battle-form-unsupported')
          ?.message,
      ).toBe("Mega Charizard X isn't available in Scarlet & Violet.");
      expect(
        issue(charizard('red-blue', { battleFormId: 10196 }), rb, 'battle-form-unsupported'),
      ).toBeDefined();
    });

    it('must belong to the Pokémon', () => {
      expect(issue(svGarchomp({ battleFormId: 10035 }), sv, 'battle-form-unknown')?.message).toBe(
        "Mega Charizard Y isn't a battle form of Garchomp.",
      );
      expect(issue(svGarchomp({ battleFormId: 99999 }), sv, 'battle-form-unknown')?.message).toBe(
        "That form isn't a battle form of Garchomp.",
      );
    });

    it('names a missing stone generically when the item is unknown', () => {
      const data = { ...national.data, items: new Map() };
      const ctx = { ...national, data };
      expect(
        issue(charizard('national', { battleFormId: 10034 }), ctx, 'battle-form-requires-item')
          ?.message,
      ).toBe('Mega Charizard X requires its item.');
    });
  });
});

describe('validateTeam', () => {
  it('accepts legal teams', () => {
    expect(validateTeam(svTeam(), sv)).toEqual([]);
    expect(validateTeam(rbTeam(), rb)).toEqual([]);
  });

  it('tags member issues with the member uid', () => {
    const team = teamOf('scarlet-violet', [svGarchomp({ uid: 'x', level: 0 })]);
    expect(validateTeam(team, sv)).toEqual([
      expect.objectContaining({ code: 'level-out-of-range', memberUid: 'x' }),
    ]);
  });

  it('flags oversized teams, duplicate species and duplicate items', () => {
    const base = svTeam().members;
    const team = teamOf('scarlet-violet', [
      ...base,
      svGarchomp({ uid: 'second', itemSlug: 'leftovers' }),
    ]);
    const teamLevel = validateTeam(team, sv).filter((i) => i.field === 'team');
    expect(teamLevel).toEqual([
      {
        field: 'team',
        code: 'team-too-large',
        message: 'A team can have at most 6 Pokémon.',
        severity: 'error',
      },
      {
        field: 'team',
        code: 'duplicate-species',
        message: 'Garchomp appears more than once (Species Clause).',
        severity: 'warning',
      },
      {
        field: 'team',
        code: 'duplicate-item',
        message: 'Leftovers is held by more than one Pokémon (Item Clause).',
        severity: 'warning',
      },
    ]);
  });

  it('treats forms as the same species and skips the item clause before Gen 3', () => {
    const forms = teamOf('scarlet-violet', [
      memberOf('rotom', 'scarlet-violet'),
      memberOf('rotom-wash', 'scarlet-violet', { uid: 'w' }),
    ]);
    expect(codes(validateTeam(forms, sv).filter((i) => i.field === 'team'))).toEqual([
      'duplicate-species',
    ]);
    const leftovers = fixtureItem('leftovers').id;
    const items = teamOf('red-blue', [
      memberOf('snorlax', 'red-blue', { itemId: leftovers }),
      memberOf('tauros', 'red-blue', { uid: 't', itemId: leftovers }),
    ]);
    expect(validateTeam(items, rb).filter((i) => i.field === 'team')).toEqual([]);
  });
});
