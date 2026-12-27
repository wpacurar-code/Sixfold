import { describe, expect, it } from 'vitest';

import { fixtureContext, fixturePokemon } from '@/test/fixtures/data';
import { memberOf } from '@/test/fixtures/teams';

import { offensiveCoverage } from './offense';

const sv = fixtureContext('scarlet-violet');
const rb = fixtureContext('red-blue');
const national = fixtureContext('national');

const covered = (coverage: ReturnType<typeof offensiveCoverage>) =>
  coverage.cells.filter((c) => c.best >= 2).map((c) => c.defender);

describe('offensiveCoverage', () => {
  it("covers what the member's own types hit super-effectively, whatever its moves", () => {
    const charizard = memberOf('charizard', 'national', { uid: 'zard', moveSlugs: ['surf'] });
    const coverage = offensiveCoverage([charizard], national);
    expect(coverage.cells).toHaveLength(18);
    expect(covered(coverage)).toEqual(['grass', 'ice', 'fighting', 'bug', 'steel']);
    expect(coverage.uncovered).toHaveLength(13);
    const by = (type: string) => coverage.cells.find((c) => c.defender === type)?.by;
    expect(by('grass')).toEqual([{ memberUid: 'zard', types: ['fire', 'flying'] }]);
    expect(by('steel')).toEqual([{ memberUid: 'zard', types: ['fire'] }]);
    expect(coverage.cells.filter((c) => c.by.length > 0).map((c) => c.defender)).toEqual(
      covered(coverage),
    );
  });

  it('uses the types of the battle form', () => {
    const megaX = memberOf('charizard', 'national', {
      itemSlug: 'charizardite-x',
      battleFormId: fixturePokemon('charizard-mega-x').id,
    });
    expect(covered(offensiveCoverage([megaX], national))).toEqual([
      'grass',
      'ice',
      'bug',
      'dragon',
      'steel',
    ]);
  });

  it('covers nothing without members', () => {
    const coverage = offensiveCoverage([], sv);
    expect(coverage.cells.every((c) => c.best === 0 && c.by.length === 0)).toBe(true);
    expect(coverage.uncovered).toHaveLength(18);
  });

  it('uses the game generation: Gen 1 Ghost cannot touch Psychic', () => {
    const cell = (slug: string, type: string) =>
      offensiveCoverage([memberOf(slug, 'red-blue', { uid: slug })], rb).cells.find(
        (c) => c.defender === type,
      );
    expect(cell('gengar', 'ghost')?.best).toBe(2);
    expect(cell('gengar', 'psychic')).toMatchObject({ best: 1, by: [] });
    expect(cell('snorlax', 'ghost')).toMatchObject({ best: 0, by: [] });
  });
});
