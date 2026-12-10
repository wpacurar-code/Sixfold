import { describe, expect, it } from 'vitest';

import { fixtureContext, fixturePokemon } from '@/test/fixtures/data';
import { memberOf } from '@/test/fixtures/teams';

import { suggest } from './suggest';

const sv = fixtureContext('scarlet-violet');
const groundWeak = ['gengar', 'garganacl', 'magnemite'].map((slug) =>
  memberOf(slug, 'scarlet-violet', { uid: slug }),
);

describe('suggest', () => {
  it('ranks candidates that patch shared weaknesses first', () => {
    const [top, ...rest] = suggest(groundWeak, sv);
    expect(top?.reasons[0]).toEqual({ kind: 'immune', type: 'Ground' });
    expect(rest.every((s) => s.score <= (top?.score ?? 0))).toBe(true);
    const rotomWash = suggest(groundWeak, sv, { limit: 50 }).find((s) => s.pokemonId === 10009);
    expect(rotomWash?.reasons).toContainEqual({ kind: 'resists', type: 'Water', count: 1 });
  });

  it('penalises candidates that share the weakness', () => {
    const all = suggest(groundWeak, sv, { limit: 50 });
    const scoreOf = (slug: string) =>
      all.find((s) => s.pokemonId === fixturePokemon(slug).id)?.score ?? NaN;
    expect(scoreOf('pikachu')).toBeLessThan(scoreOf('raichu-alola') - 0.5);
    expect(scoreOf('pikachu')).toBeLessThan(scoreOf('rotom'));
    expect(scoreOf('orthworm')).toBeLessThan(scoreOf('rotom'));
  });

  it('never suggests species already on the team', () => {
    const team = [memberOf('rotom', 'scarlet-violet')];
    const ids = suggest(team, sv, { limit: 100 }).map((s) => s.pokemonId);
    expect(ids).not.toContain(479);
    expect(ids).not.toContain(10009);
  });

  it('suggests coverage for types the team cannot hit', () => {
    const team = [
      memberOf('tauros-paldea-combat-breed', 'scarlet-violet', { moveSlugs: ['earthquake'] }),
    ];
    const sprigatito = suggest(team, sv, { limit: 100 }).find((s) => s.pokemonId === 906);
    expect(sprigatito?.reasons).toEqual([
      { kind: 'covers', type: 'Water' },
      { kind: 'covers', type: 'Ground' },
    ]);
  });

  it('falls back to stats for an empty team and is deterministic', () => {
    const first = suggest([], sv);
    expect(first[0]).toEqual({
      pokemonId: 445,
      score: 4,
      reasons: [{ kind: 'stats', text: 'BST 600' }],
    });
    expect(first[1]?.pokemonId).toBe(1003);
    expect(suggest([], sv)).toEqual(first);
    expect(first).toHaveLength(10);
  });

  it('honours options', () => {
    expect(suggest([], sv, { excludeRestricted: true }).map((s) => s.pokemonId)).not.toContain(
      1003,
    );
    expect(suggest([], sv, { limit: 3 })).toHaveLength(3);
    const candidates = [fixturePokemon('pichu'), fixturePokemon('charizard-mega-x')];
    expect(suggest([], sv, { candidates })).toEqual([{ pokemonId: 172, score: 0, reasons: [] }]);
  });

  it('breaks ties by pokemon id', () => {
    const candidates = [fixturePokemon('haunter'), fixturePokemon('gastly')];
    const scores = suggest([], sv, { candidates: [...candidates, fixturePokemon('gastly')] });
    expect(scores.map((s) => s.pokemonId)).toEqual([93, 92, 92]);
    const tie = suggest([], sv, {
      candidates: [fixturePokemon('rotom-wash'), fixturePokemon('rotom')],
    });
    expect(tie.map((s) => s.pokemonId)).toEqual([10009, 479]);
  });
});
