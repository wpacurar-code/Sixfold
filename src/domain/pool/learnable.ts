import type { Dataset, GameContext } from '@/domain/context';
import type { Learnset, PokemonEntry } from '@/data/schema';
import { memoizeWeak } from '@/domain/internal/memo';

export type LearnMethod = 'level-up' | 'machine' | 'egg' | 'tutor' | 'other';

export interface LearnSource {
  readonly method: LearnMethod;
  /** Level for level-up moves. */
  readonly level: number | null;
  /** Set when the move is inherited from a pre-evolution (that pokemon's id). */
  readonly via: number | null;
}

export interface LearnableMove {
  readonly moveId: number;
  readonly sources: readonly LearnSource[];
}

const pokemonBySlug = memoizeWeak(
  (data: Dataset): ReadonlyMap<string, PokemonEntry> =>
    new Map([...data.pokemon.values()].map((p) => [p.slug, p])),
);

/**
 * The shard learnset used for a pokemon id: its own, else its species' default form's (forms
 * that share their species' moves have no learnset of their own).
 */
export function learnsetFor(pokemonId: number, ctx: GameContext): Learnset | undefined {
  const own = ctx.shard.learnsets[String(pokemonId)];
  if (own) return own;
  const speciesId = ctx.data.pokemon.get(pokemonId)?.speciesId;
  const defaultId =
    speciesId === undefined ? undefined : ctx.data.defaultFormBySpecies.get(speciesId);
  return defaultId === undefined ? undefined : ctx.shard.learnsets[String(defaultId)];
}

/** Form suffix of a regional form's slug, e.g. `-alola` for `raichu-alola`. */
const regionalSuffix = (entry: PokemonEntry): string | null =>
  entry.formKind === 'regional' && entry.slug.startsWith(`${entry.speciesSlug}-`)
    ? entry.slug.slice(entry.speciesSlug.length)
    : null;

/**
 * The pre-evolution form a Pokémon inherits moves from: the matching regional form when the
 * shard has a learnset for it (e.g. a Galarian evolution inherits from the Galarian
 * pre-evolution), otherwise the pre-evolution species' default form.
 */
function preEvolution(entry: PokemonEntry, ctx: GameContext): PokemonEntry | undefined {
  if (entry.evolvesFrom === null) return undefined;
  const preDefaultId = ctx.data.defaultFormBySpecies.get(entry.evolvesFrom);
  const preDefault = preDefaultId === undefined ? undefined : ctx.data.pokemon.get(preDefaultId);
  const suffix = regionalSuffix(entry);
  if (preDefault && suffix !== null) {
    const regional = pokemonBySlug(ctx.data).get(`${preDefault.speciesSlug}${suffix}`);
    if (regional && ctx.shard.learnsets[String(regional.id)]) return regional;
  }
  return preDefault;
}

/** The Pokémon itself followed by its pre-evolutions, nearest first. */
function evolutionAncestry(pokemonId: number, ctx: GameContext): PokemonEntry[] {
  const chain: PokemonEntry[] = [];
  const seen = new Set<number>();
  let current = ctx.data.pokemon.get(pokemonId);
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    chain.push(current);
    current = preEvolution(current, ctx);
  }
  return chain;
}

function learnsetSources(ls: Learnset, via: number | null): [number, LearnSource][] {
  const flat = (method: LearnMethod, ids: readonly number[]): [number, LearnSource][] =>
    ids.map((id) => [id, { method, level: null, via }]);
  return [
    ...ls.levelUp.map(([id, level]): [number, LearnSource] => [
      id,
      { method: 'level-up', level, via },
    ]),
    ...flat('machine', ls.machine),
    ...flat('egg', ls.egg),
    ...flat('tutor', ls.tutor),
    ...flat('other', ls.other),
  ];
}

const sameSource = (a: LearnSource, b: LearnSource) =>
  a.method === b.method && a.level === b.level && a.via === b.via;

function computeLearnable(pokemonId: number, ctx: GameContext): readonly LearnableMove[] {
  const sources = new Map<number, LearnSource[]>();
  for (const [index, entry] of evolutionAncestry(pokemonId, ctx).entries()) {
    const ls = index === 0 ? learnsetFor(entry.id, ctx) : ctx.shard.learnsets[String(entry.id)];
    if (!ls) continue;
    for (const [moveId, source] of learnsetSources(ls, index === 0 ? null : entry.id)) {
      if (!ctx.data.moves.has(moveId)) continue;
      const list = sources.get(moveId) ?? [];
      if (!list.some((s) => sameSource(s, source))) list.push(source);
      sources.set(moveId, list);
    }
  }
  const name = (id: number) => ctx.data.moves.get(id)?.name ?? '';
  return [...sources]
    .map(([moveId, list]) => ({ moveId, sources: list }))
    .sort((a, b) => name(a.moveId).localeCompare(name(b.moveId), 'en') || a.moveId - b.moveId);
}

const learnableCache = memoizeWeak(
  (_ctx: GameContext) => new Map<number, readonly LearnableMove[]>(),
);

/**
 * Moves the Pokémon can know in this game: its own learnset (falling back to its default
 * form when the form has none) plus everything its pre-evolutions can learn, each source tagged
 * with the pre-evolution it comes from. Moves missing from the dataset are skipped. Sorted by
 * move name. Memoised per game context.
 */
export function learnableMoves(pokemonId: number, ctx: GameContext): LearnableMove[] {
  const cache = learnableCache(ctx);
  let moves = cache.get(pokemonId);
  if (!moves) {
    moves = computeLearnable(pokemonId, ctx);
    cache.set(pokemonId, moves);
  }
  return [...moves];
}

const learnableIdsCache = memoizeWeak(
  (_ctx: GameContext) => new Map<number, ReadonlySet<number>>(),
);

/** Set of move ids from `learnableMoves`, memoised per game context. */
export function learnableMoveIds(pokemonId: number, ctx: GameContext): ReadonlySet<number> {
  const cache = learnableIdsCache(ctx);
  let ids = cache.get(pokemonId);
  if (!ids) {
    ids = new Set(learnableMoves(pokemonId, ctx).map((m) => m.moveId));
    cache.set(pokemonId, ids);
  }
  return ids;
}
