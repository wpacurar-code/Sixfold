/**
 * Snapshot checks against the committed `public/data` (offline): schema validity, invariants,
 * and properties of the real upstream data that fixtures cannot capture.
 */
import { beforeAll, describe, expect, it } from 'vitest';

import { OUTPUT_DIR } from '../config.ts';
import { checkInvariants, type DataBundle } from '../invariants.ts';
import { PRE_EVOLUTION_FORMS } from '../overrides/evolutions.ts';
import { BATTLE_FORM_ITEMS } from '../overrides/forms.ts';
import { GAME_META } from '../overrides/game-features.ts';
import { loadCommittedData } from '../validate.ts';

let bundle: DataBundle;
beforeAll(async () => {
  ({ bundle } = await loadCommittedData(OUTPUT_DIR));
});

describe('committed data', () => {
  it('satisfies every snapshot invariant', () => {
    expect(checkInvariants(bundle)).toEqual([]);
  });

  it('resolves an item for every Mega and Primal form unless explicitly stone-less', () => {
    const stoneless = new Set(
      Object.entries(BATTLE_FORM_ITEMS)
        .filter(([, item]) => item === null)
        .map(([slug]) => slug),
    );
    const itemOf = new Map(
      bundle.pokemon.pokemon.flatMap((p) =>
        p.battleForms.map((f) => [f.pokemonId, f.itemId] as const),
      ),
    );
    const unresolved = bundle.pokemon.pokemon
      .filter((p) => (p.formKind === 'mega' || p.formKind === 'primal') && !stoneless.has(p.slug))
      .filter((p) => (itemOf.get(p.id) ?? null) === null)
      .map((p) => p.slug);
    expect(unresolved).toEqual([]);
  });

  it('points every form-unlocking item back at a battle form that uses it', () => {
    const byId = new Map(bundle.pokemon.pokemon.map((p) => [p.id, p]));
    for (const item of bundle.items.items.filter((i) => i.formFor !== null)) {
      const form = byId.get(item.formFor ?? 0);
      const base = byId.get(form?.baseFormId ?? 0);
      expect(base?.battleForms.find((f) => f.pokemonId === form?.id)?.itemId, item.slug).toBe(
        item.id,
      );
    }
  });

  it('has curated metadata for every game and sorts games by order', () => {
    const games = bundle.games.games;
    expect(
      games
        .filter((g) => g.kind === 'game')
        .map((g) => g.slug)
        .sort(),
    ).toEqual(Object.keys(GAME_META).sort());
    expect(games.map((g) => g.order)).toEqual([...games.map((g) => g.order)].sort((a, b) => a - b));
  });

  it('keeps generation-specific features consistent', () => {
    const game = (slug: string) => bundle.games.games.find((g) => g.slug === slug);
    expect(game('red-blue')?.features).toMatchObject({
      abilities: false,
      heldItems: false,
      statSystem: 'gen12',
    });
    expect(game('scarlet-violet')?.features).toMatchObject({ tera: true, hiddenAbilities: true });
    expect(game('legends-arceus')?.features).toMatchObject({ abilities: false, heldItems: false });
    expect(game('national')?.features).toMatchObject({
      tera: true,
      mega: true,
      zMoves: true,
      dynamax: true,
    });
  });

  it('gives the five new Megas without upstream abilities their base abilities', () => {
    const bySlug = new Map(bundle.pokemon.pokemon.map((p) => [p.slug, p]));
    expect(bySlug.get('zeraora-mega')?.abilities).toEqual(bySlug.get('zeraora')?.abilities);
  });

  it('applies every curated pre-evolution form', () => {
    const bySlug = new Map(bundle.pokemon.pokemon.map((p) => [p.slug, p]));
    for (const [slug, pre] of Object.entries(PRE_EVOLUTION_FORMS)) {
      const entry = bySlug.get(slug);
      expect(entry, slug).toBeDefined();
      expect(entry?.evolvesFromPokemonId, slug).toBe(pre === null ? null : bySlug.get(pre)?.id);
    }
    // Derived by regional token: `darmanitan-galar-standard` is not `darumaka` + suffix.
    expect(bySlug.get('darmanitan-galar-standard')?.evolvesFromPokemonId).toBe(
      bySlug.get('darumaka-galar')?.id,
    );
    expect(bySlug.get('raichu-alola')?.evolvesFromPokemonId).toBe(bySlug.get('pikachu')?.id);
  });
});
