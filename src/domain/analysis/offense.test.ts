import { describe, expect, it } from 'vitest';

import { fixtureContext, fixtureMove } from '@/test/fixtures/data';
import { memberOf, svGarchomp } from '@/test/fixtures/teams';

import { damagingMoves, offensiveCoverage } from './offense';

const sv = fixtureContext('scarlet-violet');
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
