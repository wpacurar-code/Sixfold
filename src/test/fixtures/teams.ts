/**
 * Team and member builders on top of the fixture dataset. Members start from the domain's
 * `createMember` defaults for the game, so they are realistic and legal unless overridden.
 */
import { createMember } from '@/domain/team/factory';
import type { Team, TeamMember } from '@/domain/team/model';

import {
  fixtureContext,
  fixtureItem,
  fixtureMove,
  fixturePokemon,
  type FixtureGameSlug,
} from './data';

export const FIXTURE_NOW = '2026-12-10T08:00:00.000Z';

export interface MemberSpec extends Partial<Omit<TeamMember, 'moves'>> {
  /** Move slugs (up to four), replacing the default moves. */
  readonly moveSlugs?: readonly string[];
  /** Item slug; an explicit `itemId` takes precedence. */
  readonly itemSlug?: string;
}

/** A member of `pokemonSlug` for `game`, with optional overrides. */
export function memberOf(
  pokemonSlug: string,
  game: FixtureGameSlug,
  spec: MemberSpec = {},
): TeamMember {
  const { moveSlugs, itemSlug, ...overrides } = spec;
  const entry = fixturePokemon(pokemonSlug);
  const base = createMember(entry.id, overrides.uid ?? `${pokemonSlug}-1`, fixtureContext(game));
  const moveIds = moveSlugs?.map((slug) => fixtureMove(slug).id);
  return {
    ...base,
    ...(itemSlug === undefined ? {} : { itemId: fixtureItem(itemSlug).id }),
    ...overrides,
    ...(moveIds === undefined
      ? {}
      : {
          moves: [moveIds[0] ?? null, moveIds[1] ?? null, moveIds[2] ?? null, moveIds[3] ?? null],
        }),
  };
}

/** A saved team for `game`. */
export function teamOf(
  game: FixtureGameSlug,
  members: readonly TeamMember[],
  overrides: Partial<Omit<Team, 'game' | 'members'>> = {},
): Team {
  return {
    id: `team-${game}`,
    name: 'Fixture Team',
    game,
    members: [...members],
    createdAt: FIXTURE_NOW,
    updatedAt: FIXTURE_NOW,
    ...overrides,
  };
}

/** A legal, competitive-looking Scarlet & Violet Garchomp. */
export function svGarchomp(spec: MemberSpec = {}): TeamMember {
  return memberOf('garchomp', 'scarlet-violet', {
    uid: 'garchomp',
    nickname: 'Chompy',
    gender: 'F',
    nature: 'jolly',
    itemSlug: 'choice-scarf',
    evs: [4, 252, 0, 0, 0, 252],
    moveSlugs: ['earthquake', 'dragon-claw', 'stone-edge', 'swords-dance'],
    teraType: 'steel',
    ...spec,
  });
}

/** A full, legal Scarlet & Violet team. Its one shared weakness is Grass (3 weak, 1 resist). */
export function svTeam(): Team {
  return teamOf(
    'scarlet-violet',
    [
      svGarchomp(),
      memberOf('gengar', 'scarlet-violet', {
        uid: 'gengar',
        nature: 'timid',
        itemSlug: 'life-orb',
        evs: [0, 0, 0, 252, 4, 252],
        moveSlugs: ['shadow-ball', 'sludge-bomb', 'dark-pulse', 'protect'],
      }),
      memberOf('garganacl', 'scarlet-violet', {
        uid: 'garganacl',
        nature: 'careful',
        itemSlug: 'leftovers',
        evs: [252, 0, 4, 0, 252, 0],
        moveSlugs: ['salt-cure', 'stealth-rock', 'protect', 'earthquake'],
      }),
      memberOf('dondozo', 'scarlet-violet', {
        uid: 'dondozo',
        nature: 'impish',
        itemSlug: 'sitrus-berry',
        evs: [252, 0, 252, 0, 4, 0],
        moveSlugs: ['surf', 'earthquake', 'rest', 'protect'],
      }),
      memberOf('rotom-wash', 'scarlet-violet', {
        uid: 'rotom-wash',
        nature: 'bold',
        itemSlug: 'assault-vest',
        evs: [252, 0, 252, 4, 0, 0],
        moveSlugs: ['hydro-pump', 'thunderbolt', 'shadow-ball', 'dark-pulse'],
      }),
      memberOf('clefable', 'scarlet-violet', {
        uid: 'clefable',
        nature: 'calm',
        itemSlug: 'focus-sash',
        evs: [252, 0, 4, 0, 252, 0],
        moveSlugs: ['moonblast', 'flamethrower', 'ice-beam', 'protect'],
      }),
    ],
    { id: 'team-sv', name: 'Paldea Squad' },
  );
}

/** A classic Red & Blue team (no abilities, items or natures). */
export function rbTeam(): Team {
  return teamOf(
    'red-blue',
    [
      memberOf('snorlax', 'red-blue', {
        uid: 'snorlax',
        moveSlugs: ['body-slam', 'earthquake', 'rest', 'ice-beam'],
      }),
      memberOf('gengar', 'red-blue', {
        uid: 'gengar',
        moveSlugs: ['night-shade', 'hypnosis', 'psychic', 'confuse-ray'],
      }),
      memberOf('tauros', 'red-blue', {
        uid: 'tauros',
        moveSlugs: ['body-slam', 'earthquake', 'strength', 'rest'],
      }),
    ],
    { id: 'team-rb', name: 'Kanto Classics' },
  );
}
