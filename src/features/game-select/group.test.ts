import { describe, expect, it } from 'vitest';

import { fixtureFiles } from '@/test/fixtures/data';

import { defaultGame, generationLabel, groupGames } from './group';

describe('groupGames', () => {
  it('separates National mode and orders generations newest first', () => {
    const { national, generations } = groupGames(fixtureFiles.games);
    expect(national?.slug).toBe('national');
    expect(generations.map((g) => g.generation)).toEqual([9, 8, 1]);
    expect(generations[0]?.label).toBe('Generation IX');
  });

  it('defaults new teams to the newest mainline game with complete data', () => {
    expect(defaultGame(fixtureFiles.games)?.slug).toBe('scarlet-violet');
    expect(defaultGame([])).toBeUndefined();
  });

  it('labels generations with roman numerals', () => {
    expect(generationLabel(4)).toBe('Generation IV');
  });
});
