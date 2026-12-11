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

/** Every form of each species, by id. */
const formsBySpecies = memoizeWeak((data: Dataset): ReadonlyMap<number, PokemonEntry[]> => {
  const map = new Map<number, PokemonEntry[]>();
  for (const p of [...data.pokemon.values()].sort((a, b) => a.id - b.id)) {
    const list = map.get(p.speciesId) ?? [];
    list.push(p);
    map.set(p.speciesId, list);
  }
  return map;
});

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

const REGIONAL_TOKENS: ReadonlySet<string> = new Set(['alola', 'galar', 'hisui', 'paldea']);

/**
 * Regional token of a form's slug (`raichu-alola` → `alola`, `darmanitan-galar-standard` →
 * `galar`); `null` for non-regional forms.
 */
const regionalToken = (entry: PokemonEntry): string | null => {
  if (entry.slug === entry.speciesSlug || !entry.slug.startsWith(`${entry.speciesSlug}-`)) {
    return null;
  }
  const tokens = entry.slug.slice(entry.speciesSlug.length + 1).split('-');
  if (tokens.includes('cap')) return null;
  return tokens.find((token) => REGIONAL_TOKENS.has(token)) ?? null;
};

/**
 * The pre-evolution form a Pokémon inherits moves from. The data names it exactly
 * (`evolvesFromPokemonId`, curated in the ETL for evolutions that only exist from a regional
 * form, such as Clodsire ← Paldean Wooper). Data without that field falls back to the
 * pre-evolution species' form with the same regional token when the shard has a learnset for
 * it (Galarian Darmanitan ← Galarian Darumaka), otherwise its default form.
 */
function preEvolution(entry: PokemonEntry, ctx: GameContext): PokemonEntry | undefined {
  if (entry.evolvesFromPokemonId !== undefined) {
    return entry.evolvesFromPokemonId === null
      ? undefined
      : ctx.data.pokemon.get(entry.evolvesFromPokemonId);
  }
  if (entry.evolvesFrom === null) return undefined;
  const preDefaultId = ctx.data.defaultFormBySpecies.get(entry.evolvesFrom);
  const preDefault = preDefaultId === undefined ? undefined : ctx.data.pokemon.get(preDefaultId);
  const token = regionalToken(entry);
  if (token !== null) {
    const regional = formsBySpecies(ctx.data)
      .get(entry.evolvesFrom)
      ?.find((form) => regionalToken(form) === token && !form.battleOnly);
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
