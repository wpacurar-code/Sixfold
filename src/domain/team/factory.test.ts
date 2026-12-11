import { describe, expect, it } from 'vitest';

import { fixtureContext, fixtureMove, fixturePokemon } from '@/test/fixtures/data';

import { svGarchomp } from '@/test/fixtures/teams';

import { createMember, createTeam, defaultLevel, normalizeMemberForGame } from './factory';
import { validateMember } from './validate';
import { TeamMemberSchema, TeamSchema } from './model';

const moveId = (slug: string) => fixtureMove(slug).id;

describe('createTeam', () => {
  it('creates an empty, schema-valid team', () => {
    const team = createTeam({
      id: 't1',
      name: 'My Team',
      game: 'scarlet-violet',
      now: '2026-12-10T00:00:00.000Z',
    });
    expect(team).toEqual({
      id: 't1',
      name: 'My Team',
      game: 'scarlet-violet',
      members: [],
      createdAt: '2026-12-10T00:00:00.000Z',
      updatedAt: '2026-12-10T00:00:00.000Z',
    });
    expect(TeamSchema.safeParse(team).success).toBe(true);
  });
});

describe('createMember', () => {
  it('builds a modern default member', () => {
    const member = createMember(445, 'u1', fixtureContext('scarlet-violet'));
    expect(member).toEqual({
      uid: 'u1',
      pokemonId: 445,
      nickname: null,
      level: 50,
      gender: null,
      shiny: false,
      abilityId: 8,
      itemId: null,
      nature: null,
      evs: [0, 0, 0, 0, 0, 0],
      ivs: [31, 31, 31, 31, 31, 31],
      moves: [moveId('dig'), moveId('slash'), moveId('bulldoze'), moveId('tackle')],
      teraType: 'dragon',
      battleFormId: null,
    });
    expect(TeamMemberSchema.safeParse(member).success).toBe(true);
  });

  it('builds a Gen 1 default member', () => {
    const member = createMember(6, 'u2', fixtureContext('red-blue'));
    expect(member).toMatchObject({
      level: 100,
      abilityId: null,
      evs: [252, 252, 252, 252, 252, 252],
      ivs: [15, 15, 15, 15, 15, 15],
      teraType: null,
      moves: [moveId('flamethrower'), moveId('slash'), moveId('ember'), moveId('scratch')],
    });
  });

  it('only picks moves learnt at or below the level and pads with null', () => {
    const member = createMember(906, 'u3', fixtureContext('sword-shield'));
    expect(member.teraType).toBeNull();
    // Sprigatito is not in Sword & Shield: no learnset, no moves.
    expect(member.moves).toEqual([null, null, null, null]);
    const pichu = createMember(172, 'u4', fixtureContext('scarlet-violet'));
    expect(pichu.moves).toEqual([moveId('thunder-wave'), moveId('thunder-shock'), null, null]);
  });

  it('uses the resolved typing for the tera type and the default-form learnset for forms', () => {
    const ctx = fixtureContext('sword-shield');
    const rotomWash = createMember(10009, 'u5', ctx);
    expect(rotomWash.moves).toEqual([
      moveId('confuse-ray'),
      moveId('thunder-wave'),
      moveId('thunder-shock'),
      null,
    ]);
    expect(createMember(35, 'u6', fixtureContext('national')).teraType).toBe('fairy');
  });

  it('falls back to the secondary ability', () => {
    const ctx = fixtureContext('scarlet-violet');
    const odd = { ...ctx, data: { ...ctx.data, pokemon: new Map(ctx.data.pokemon) } };
    const garchomp = ctx.data.pokemon.get(445);
    if (!garchomp) throw new Error('fixture');
    odd.data.pokemon.set(445, {
      ...garchomp,
      abilities: { primary: null, secondary: 24, hidden: null },
    });
    expect(createMember(445, 'u7', odd).abilityId).toBe(24);
  });

  it('throws on an unknown pokemon (programmer error)', () => {
    expect(() => createMember(99999, 'u8', fixtureContext('scarlet-violet'))).toThrow(
      /unknown pokemon/,
    );
  });
});

describe('defaultLevel', () => {
  it('depends on the stat system', () => {
    const rb = fixtureContext('red-blue');
    const sv = fixtureContext('scarlet-violet');
    expect([defaultLevel(rb), defaultLevel(sv)]).toEqual([100, 50]);
  });
});

describe('normalizeMemberForGame', () => {
  const rb = fixtureContext('red-blue');
  const sv = fixtureContext('scarlet-violet');

  it('clamps IVs to DVs, shares the Special DV and derives the HP DV in Gen 1/2', () => {
    const member = svGarchomp({ ivs: [31, 31, 20, 14, 31, 0] });
    const normalized = normalizeMemberForGame(member, rb);
    // Atk 15 (odd), Def 15 (odd), Spe 0 (even), Special 14 (even) → HP DV 0b1100 = 12.
    expect(normalized.ivs).toEqual([12, 15, 15, 14, 14, 0]);
    expect(normalized).toEqual({ ...member, ivs: [12, 15, 15, 14, 14, 0] });
  });

  it('leaves the derived fields clear of validation errors after a game switch', () => {
    const snorlax = createMember(fixturePokemon('snorlax').id, 's', sv);
    const moved = normalizeMemberForGame(snorlax, rb);
    expect(validateMember(moved, rb).filter((i) => i.field === 'ivs')).toEqual([]);
  });

  it('returns the same object when nothing changes, and ignores other stat systems', () => {
    const member = createMember(fixturePokemon('snorlax').id, 's', rb);
    expect(normalizeMemberForGame(member, rb)).toBe(member);
    const modern = svGarchomp({ ivs: [31, 0, 31, 31, 31, 31] });
    expect(normalizeMemberForGame(modern, sv)).toBe(modern);
  });
});
