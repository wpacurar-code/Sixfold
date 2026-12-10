/**
 * items.json: held items (by category — upstream "holdable" flags are incomplete) and berries,
 * plus per-game item availability for the shards.
 */
import type { FormKind, Game, Item, ItemCategory } from '../../../src/data/schema.ts';
import { ENGLISH } from '../config.ts';
import { ITEM_EFFECT_OVERRIDES } from '../overrides/items.ts';
import type { Row, Tables } from '../tables.ts';
import { cleanProse, toSlug } from '../text.ts';
import { must } from '../util.ts';

/** `item_categories.id` → schema category. Categories not listed are not held items. */
const CATEGORY_BY_ID: ReadonlyMap<number, ItemCategory> = new Map([
  [3, 'berry'], // medicine
  [4, 'berry'], // other
  [5, 'berry'], // in-a-pinch
  [6, 'berry'], // picky-healing
  [7, 'berry'], // type-protection
  [12, 'held'], // held-items
  [13, 'choice'],
  [15, 'held'], // bad-held-items
  [17, 'plate'],
  [18, 'species'], // species-specific
  [19, 'type-boost'], // type-enhancement
  [42, 'gem'], // jewels
  [44, 'mega-stone'],
  [45, 'memory'],
  [46, 'z-crystal'],
]);

export const MEGA_STONE_CATEGORY_ID = 44;

/** Earliest/latest generation an item can be listed for (Gen I had no held items). */
const MIN_ITEM_GEN = 2;
const MAX_ITEM_GEN = 9;

/** Held Z-Crystals are stored as `normalium-z--held`; the bag variant is a key item. */
export function normalizeItemSlug(identifier: string): string {
  return toSlug(identifier.replace(/--held$/, ''));
}

/**
 * Upstream identifiers are not unique (`roseli-berry` exists as 723 and 2279): keep the lowest
 * id per normalised slug.
 */
export function dedupeItems(items: readonly Row<'items'>[]): Row<'items'>[] {
  const bySlug = new Map<string, Row<'items'>>();
  for (const item of [...items].sort((a, b) => a.id - b.id)) {
    const slug = normalizeItemSlug(item.identifier);
    if (!bySlug.has(slug)) bySlug.set(slug, item);
  }
  return [...bySlug.values()];
}

export interface ItemContext {
  /** Item id → battle-only Pokémon id it unlocks (Mega Stones, orbs, Rusted Sword/Shield). */
  readonly formForItem: ReadonlyMap<number, number>;
  /** Generation in which a Pokémon (form) was introduced. */
  readonly generationOfPokemon: (pokemonId: number) => number;
  /** Item ids that are not in a held-item category but trigger a battle form (Red/Blue Orb). */
  readonly extraItemIds: ReadonlySet<number>;
  /** Effect text for a form-unlocking item without upstream prose (new Mega Stones). */
  readonly formItemEffect: (pokemonId: number) => string;
}

/**
 * First generation an item is usable: for form-unlocking items, the generation of their form
 * (the Blue Orb existed as a key item in Gen III but triggers Primal Reversion from Gen VI);
 * otherwise the earliest `item_game_indices` generation; else Gen IX (new items without
 * indices). Clamped to Gen II–IX.
 */
export function itemSinceGen(
  itemId: number,
  indexGens: readonly number[],
  ctx: Pick<ItemContext, 'formForItem' | 'generationOfPokemon'>,
): number {
  const form = ctx.formForItem.get(itemId);
  const gen =
    form !== undefined
      ? ctx.generationOfPokemon(form)
      : indexGens.length > 0
        ? Math.min(...indexGens)
        : MAX_ITEM_GEN;
  return Math.min(MAX_ITEM_GEN, Math.max(MIN_ITEM_GEN, gen));
}

function itemEffect(item: Row<'items'>, upstream: string, ctx: ItemContext): string {
  const override = ITEM_EFFECT_OVERRIDES[normalizeItemSlug(item.identifier)];
  if (override !== undefined) return override;
  const form = ctx.formForItem.get(item.id);
  return upstream === '' && form !== undefined ? ctx.formItemEffect(form) : upstream;
}

export function buildItems(t: Tables, ctx: ItemContext): Item[] {
  const names = new Map(
    t.item_names.filter((r) => r.local_language_id === ENGLISH).map((r) => [r.item_id, r.name]),
  );
  const effects = new Map(
    t.item_prose
      .filter((r) => r.local_language_id === ENGLISH)
      .map((r) => [r.item_id, r.short_effect]),
  );
  const indexGens = new Map<number, number[]>();
  for (const row of t.item_game_indices) {
    indexGens.set(row.item_id, [...(indexGens.get(row.item_id) ?? []), row.generation_id]);
  }
  return dedupeItems(t.items)
    .flatMap((item) => {
      const category =
        CATEGORY_BY_ID.get(item.category_id) ??
        (ctx.extraItemIds.has(item.id) ? 'species' : undefined);
      if (category === undefined) return [];
      return [
        {
          id: item.id,
          slug: normalizeItemSlug(item.identifier),
          name: must(names, item.id, 'item name'),
          category,
          sinceGen: itemSinceGen(item.id, indexGens.get(item.id) ?? [], ctx),
          shortEffect: itemEffect(item, cleanProse(effects.get(item.id) ?? null), ctx),
          formFor: ctx.formForItem.get(item.id) ?? null,
        },
      ];
    })
    .sort((a, b) => a.id - b.id);
}

/**
 * Item ids available in a game:
 * - nothing when the game has no held items;
 * - Mega Stones / orbs only with Mega Evolution, and only once their form exists;
 * - Z-Crystals only with Z-Moves; Gems only in Gen V (all but the Normal Gem were removed
 *   afterwards) and National mode;
 * - everything else by `sinceGen`.
 */
export function itemsForGame(
  items: readonly Item[],
  game: Game,
  formIntroducedOrder: (pokemonId: number) => number,
  formKindOf: (pokemonId: number) => FormKind,
): number[] {
  if (!game.features.heldItems) return [];
  const national = game.kind === 'national';
  return items
    .filter((item) => {
      if (item.sinceGen > game.generation) return false;
      if (item.formFor !== null) {
        const kind = formKindOf(item.formFor);
        const needsMega = kind === 'mega' || kind === 'primal';
        if (needsMega && !game.features.mega) return false;
        if (formIntroducedOrder(item.formFor) > game.order) return false;
      }
      if (item.category === 'mega-stone') return game.features.mega;
      if (item.category === 'z-crystal') return game.features.zMoves;
      if (item.category === 'gem') return game.generation === 5 || national;
      return true;
    })
    .map((item) => item.id);
}
