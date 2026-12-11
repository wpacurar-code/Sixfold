/**
 * Pre-evolution inheritance against the committed data (`public/data`): evolutions that only
 * exist from a regional form must inherit from that form, never the default pre-evolution.
 */
import { beforeAll, describe, expect, it } from 'vitest';

import type { GameContext } from '@/domain/context';
import { realContext, realMoveId, realPokemon } from '@/test/fixtures/real-data';

import { learnableMoveIds, learnableMoves, learnsetFor } from './learnable';

let sv: GameContext;
let swsh: GameContext;
let national: GameContext;
beforeAll(async () => {
  [sv, swsh, national] = await Promise.all([
    realContext('scarlet-violet'),
    realContext('sword-shield'),
    realContext('national'),
  ]);
});

/** Pokémon ids the learnable moves are inherited `via`. */
const viaIds = (slug: string, ctx: GameContext) =>
  new Set(
    learnableMoves(realPokemon(ctx.data, slug).id, ctx).flatMap((m) =>
      m.sources.flatMap((s) => (s.via === null ? [] : [s.via])),
    ),
  );
const idOf = (slug: string, ctx: GameContext) => realPokemon(ctx.data, slug).id;

/** Regional-only evolution → its real pre-evolution form and the wrong default one. */
const REGIONAL_ONLY: readonly (readonly [string, string, string])[] = [
  ['clodsire', 'wooper-paldea', 'wooper'],
  ['obstagoon', 'linoone-galar', 'linoone'],
  ['perrserker', 'meowth-galar', 'meowth'],
  ['sirfetchd', 'farfetchd-galar', 'farfetchd'],
  ['cursola', 'corsola-galar', 'corsola'],
  ['mr-rime', 'mr-mime-galar', 'mr-mime'],
  ['runerigus', 'yamask-galar', 'yamask'],
  ['overqwil', 'qwilfish-hisui', 'qwilfish'],
  ['sneasler', 'sneasel-hisui', 'sneasel'],
  ['darmanitan-galar-standard', 'darumaka-galar', 'darumaka'],
];

describe('learnableMoves on the committed data', () => {
  it.each(REGIONAL_ONLY)('%s inherits from %s, not %s (National)', (slug, right, wrong) => {
    const via = viaIds(slug, national);
    expect(via.has(idOf(right, national))).toBe(true);
    expect(via.has(idOf(wrong, national))).toBe(false);
  });

  it('keeps Johto Wooper moves off Clodsire in Scarlet & Violet', () => {
    const ids = learnableMoveIds(idOf('clodsire', sv), sv);
    for (const move of ['ice-beam', 'blizzard', 'aqua-tail']) {
      expect(ids.has(realMoveId(sv.data, move)), move).toBe(false);
    }
    expect(viaIds('clodsire', sv)).toEqual(new Set([idOf('wooper-paldea', sv)]));
  });

  it("gives Sneasler only its own and Hisuian Sneasel's moves in Scarlet & Violet", () => {
    const own = learnsetFor(idOf('sneasler', sv), sv);
    const expected = new Set([
      ...learnableMoveIds(idOf('sneasel-hisui', sv), sv),
      ...(own ? [...own.levelUp.map(([id]) => id), ...own.machine, ...own.egg, ...own.tutor] : []),
      ...(own?.other ?? []),
    ]);
    expect(new Set(learnableMoveIds(idOf('sneasler', sv), sv))).toEqual(expected);
    expect(viaIds('sneasler', sv)).toEqual(new Set([idOf('sneasel-hisui', sv)]));
  });

  it('matches Galarian Darmanitan to Galarian Darumaka despite its -galar-standard suffix', () => {
    expect(viaIds('darmanitan-galar-standard', swsh)).toEqual(
      new Set([idOf('darumaka-galar', swsh)]),
    );
  });

  it('still lets Alolan Raichu inherit from ordinary Pikachu and Pichu', () => {
    expect(viaIds('raichu-alola', sv)).toEqual(new Set([idOf('pikachu', sv), idOf('pichu', sv)]));
  });

  it('gives Bloodmoon Ursaluna no pre-evolution moves', () => {
    expect(viaIds('ursaluna-bloodmoon', sv)).toEqual(new Set());
  });
});
