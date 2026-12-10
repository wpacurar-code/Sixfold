/**
 * Held-item options for the item picker: the game's items grouped by category, with the items
 * that matter for this Pokémon (its battle-form stones and orbs) pinned first. Pure; the
 * resolved item list is memoised per game context.
 */
import type { Item, ItemCategory } from '@/data/schema';
import type { GameContext } from '@/domain';

export interface ItemGroup {
  readonly id: string;
  readonly label: string;
  readonly items: readonly Item[];
}

/** Display order: everyday competitive items first, niche species items last. */
export const ITEM_CATEGORY_ORDER: readonly ItemCategory[] = [
  'held',
  'choice',
  'berry',
  'type-boost',
  'gem',
  'plate',
  'memory',
  'z-crystal',
  'species',
  'mega-stone',
  'other',
];

export const ITEM_CATEGORY_LABELS: Readonly<Record<ItemCategory, string>> = {
  held: 'Held items',
  choice: 'Choice items',
  berry: 'Berries',
  'type-boost': 'Type boosters',
  gem: 'Gems',
  plate: 'Plates',
  memory: 'Memories',
  'z-crystal': 'Z-Crystals',
  species: 'Species items',
  'mega-stone': 'Mega Stones & orbs',
  other: 'Other',
};

const itemsCache = new WeakMap<GameContext, readonly Item[]>();

/** Items usable in the game, resolved and sorted by name. Memoised per context. */
export function gameItems(ctx: GameContext): readonly Item[] {
  const cached = itemsCache.get(ctx);
  if (cached) return cached;
  const items = ctx.shard.items
    .flatMap((id) => ctx.data.items.get(id) ?? [])
    .sort((a, b) => a.name.localeCompare(b.name, 'en'));
  itemsCache.set(ctx, items);
  return items;
}

/**
 * Groups `items` by category in `ITEM_CATEGORY_ORDER`. Items whose id is in `featuredIds` are
 * pulled into a leading "For this Pokémon" group, in `featuredIds` order. Empty groups are
 * dropped.
 */
export function groupItems(
  items: readonly Item[],
  featuredIds: readonly number[] = [],
): ItemGroup[] {
  const featured = new Set(featuredIds);
  const byCategory = new Map<ItemCategory, Item[]>();
  const pinned: Item[] = [];
  for (const item of items) {
    if (featured.has(item.id)) {
      pinned.push(item);
      continue;
    }
    const list = byCategory.get(item.category) ?? [];
    list.push(item);
    byCategory.set(item.category, list);
  }
  pinned.sort((a, b) => featuredIds.indexOf(a.id) - featuredIds.indexOf(b.id));
  const groups: ItemGroup[] = [];
  if (pinned.length > 0) groups.push({ id: 'featured', label: 'For this Pokémon', items: pinned });
  for (const category of ITEM_CATEGORY_ORDER) {
    const list = byCategory.get(category);
    if (list && list.length > 0) {
      groups.push({ id: category, label: ITEM_CATEGORY_LABELS[category], items: list });
    }
  }
  return groups;
}
