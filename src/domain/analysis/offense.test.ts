import { describe, expect, it } from 'vitest';

import { fixtureContext, fixtureMove } from '@/test/fixtures/data';
import { memberOf, svGarchomp } from '@/test/fixtures/teams';

import type { GameContext } from '@/domain/context';

import { damagingMoves, offensiveCoverage, resolveMemberMove } from './offense';

const sv = fixtureContext('scarlet-violet');
const rb = fixtureContext('red-blue');
const id = (slug: string) => fixtureMove(slug).id;

describe('offensiveCoverage', () => {
  it('finds the best multiplier and its contributors per defending type', () => {
    const coverage = offensiveCoverage([svGarchomp()], sv);
    expect(coverage.cells).toHaveLength(18);
    expect(coverage.cells.find((c) => c.defender === 'fire')).toEqual({
      defender: 'fire',
      best: 2,
      by: [
        { memberUid: 'garchomp', moveId: id('earthquake') },
        { memberUid: 'garchomp', moveId: id('stone-edge') },
      ],
    });
    expect(coverage.cells.find((c) => c.defender === 'fairy')?.best).toBe(1);
    expect(coverage.uncovered).toEqual([
      'normal',
      'water',
      'grass',
      'fighting',
      'ground',
      'psychic',
      'ghost',
      'dark',
      'fairy',
    ]);
  });

  it('reports nothing covered for a team without attacks', () => {
    const coverage = offensiveCoverage(
      [svGarchomp({ moveSlugs: ['swords-dance', 'protect'] })],
      sv,
    );
    expect(coverage.cells.every((c) => c.best === 0 && c.by.length === 0)).toBe(true);
    expect(coverage.uncovered).toHaveLength(18);
  });

  it('uses the game generation: Gen 1 Ghost moves cannot touch Psychic', () => {
    const rb = fixtureContext('red-blue');
    const gengar = memberOf('gengar', 'red-blue', { moveSlugs: ['night-shade', 'hypnosis'] });
    const coverage = offensiveCoverage([gengar], rb);
    expect(coverage.cells.find((c) => c.defender === 'psychic')?.best).toBe(0);
    expect(coverage.cells.find((c) => c.defender === 'ghost')?.best).toBe(2);
    expect(coverage.cells.find((c) => c.defender === 'psychic')?.by).toEqual([]);
  });
});

describe('damagingMoves', () => {
  it('skips status, duplicate and unknown moves and resolves history', () => {
    const rb = fixtureContext('red-blue');
    const member = {
      ...memberOf('nidoran-f', 'red-blue'),
      moves: [id('bite'), id('bite'), 99999, id('swords-dance')] as [
        number,
        number,
        number,
        number,
      ],
    };
    const attacks = damagingMoves([member], rb);
    expect(attacks).toHaveLength(1);
    expect(attacks[0]?.move.type).toBe('normal');
  });
});

describe('Hidden Power', () => {
  /** The fixture data in a Gen 7 game and a Gen 2 game (both have Hidden Power). */
  const gen7: GameContext = { ...sv, game: { ...sv.game, generation: 7 } };
  const gen2: GameContext = { ...rb, game: { ...rb.game, generation: 2 } };
  const hpIce = memberOf('gengar', 'scarlet-violet', {
    uid: 'hp',
    moveSlugs: ['hidden-power'],
    ivs: [31, 30, 30, 31, 31, 31],
  });

  it("is analysed with the type from the member's IVs", () => {
    const dragon = offensiveCoverage([hpIce], gen7).cells.find((c) => c.defender === 'dragon');
    expect(dragon).toEqual({
      defender: 'dragon',
      best: 2,
      by: [{ memberUid: 'hp', moveId: id('hidden-power') }],
    });
  });

  it('stays Normal in games without Hidden Power', () => {
    expect(offensiveCoverage([hpIce], sv).cells.find((c) => c.defender === 'dragon')?.best).toBe(1);
    expect(resolveMemberMove(fixtureMove('hidden-power'), hpIce, sv).type).toBe('normal');
  });

  it('takes its pre-split category from the resolved type in Gen 2', () => {
    const hiddenPower = fixtureMove('hidden-power');
    expect(resolveMemberMove(hiddenPower, { ivs: [3, 14, 12, 15, 15, 15] }, gen2)).toMatchObject({
      type: 'fire',
      category: 'special',
    });
    expect(resolveMemberMove(hiddenPower, { ivs: [15, 12, 15, 15, 15, 15] }, gen2)).toMatchObject({
      type: 'ground',
      category: 'physical',
    });
  });

  it('leaves other moves to resolveMove', () => {
    expect(resolveMemberMove(fixtureMove('earthquake'), hpIce, gen7).type).toBe('ground');
  });
});
