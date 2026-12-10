/**
 * Derived, game-aware facts about a Pokémon for the card and detail sheet: evolution line,
 * type defenses, abilities, measurements and the move list for the "Learns move" filter.
 */
import type { AbilitySlots, Move, PokemonEntry, StatKey, StatTuple, TypeSlug } from '@/data/schema';
import { effectiveness, isInPool, typesInGen, type Dataset, type GameContext } from '@/domain';

// ---------------------------------------------------------------------------------------------
// Evolution line
// ---------------------------------------------------------------------------------------------

export interface EvolutionMember {
  readonly entry: PokemonEntry;
  /** Part of the game's pool, so the sheet can switch to it. */
  readonly inPool: boolean;
}

const slugIndex = new WeakMap<Dataset, ReadonlyMap<string, PokemonEntry>>();

function pokemonBySlug(data: Dataset): ReadonlyMap<string, PokemonEntry> {
  let index = slugIndex.get(data);
  if (!index) {
    index = new Map([...data.pokemon.values()].map((p) => [p.slug, p]));
    slugIndex.set(data, index);
  }
  return index;
}

/** `-alola` for `raichu-alola`; `null` unless the entry is a regional form. */
function regionalSuffix(entry: PokemonEntry): string | null {
  return entry.formKind === 'regional' && entry.slug.startsWith(`${entry.speciesSlug}-`)
    ? entry.slug.slice(entry.speciesSlug.length)
    : null;
}

/** The form of `speciesId` that belongs with `entry`'s line (its regional variant if any). */
function formOf(speciesId: number, suffix: string | null, ctx: GameContext) {
  const defaultId = ctx.data.defaultFormBySpecies.get(speciesId);
  const base = defaultId === undefined ? undefined : ctx.data.pokemon.get(defaultId);
  if (!base || suffix === null) return base;
  const regional = pokemonBySlug(ctx.data).get(`${base.speciesSlug}${suffix}`);
  return regional && isInPool(regional.id, ctx) ? regional : base;
}

const existsInGame = (entry: PokemonEntry, ctx: GameContext) =>
  ctx.game.kind === 'national' || entry.generation <= ctx.game.generation;

/**
 * The whole evolution family of `entry`, as stages from the base form outwards (branches share
 * a stage, e.g. Eevee's eight evolutions). Species introduced after the game are left out.
 */
export function evolutionStages(entry: PokemonEntry, ctx: GameContext): EvolutionMember[][] {
  const suffix = regionalSuffix(entry);
  let root = entry;
  const seen = new Set<number>([entry.speciesId]);
  while (root.evolvesFrom !== null && !seen.has(root.evolvesFrom)) {
    seen.add(root.evolvesFrom);
    const previous = formOf(root.evolvesFrom, suffix, ctx);
    if (!previous || !existsInGame(previous, ctx)) break;
    root = previous;
  }
  const rootMember = root.speciesId === entry.speciesId ? entry : root;
  const stages: EvolutionMember[][] = [];
  const visited = new Set<number>([rootMember.speciesId]);
  let frontier = [rootMember];
  while (frontier.length > 0) {
    stages.push(frontier.map((p) => ({ entry: p, inPool: isInPool(p.id, ctx) })));
    const next: PokemonEntry[] = [];
    for (const p of frontier) {
      for (const speciesId of p.evolvesTo) {
        if (visited.has(speciesId)) continue;
        visited.add(speciesId);
        const evolution = speciesId === entry.speciesId ? entry : formOf(speciesId, suffix, ctx);
        if (evolution && existsInGame(evolution, ctx)) next.push(evolution);
      }
    }
    frontier = next;
  }
  return stages;
}

// ---------------------------------------------------------------------------------------------
// Type defenses
// ---------------------------------------------------------------------------------------------

/** Non-neutral multipliers, most dangerous first. */
export const DEFENSE_MULTIPLIERS = [4, 2, 0.5, 0.25, 0] as const;
export type DefenseMultiplier = (typeof DEFENSE_MULTIPLIERS)[number];

export interface DefenseGroup {
  readonly multiplier: DefenseMultiplier;
  readonly types: readonly TypeSlug[];
}

/** Attacking types grouped by the damage they deal to `types` in the game's generation. */
export function defenseGroups(types: readonly TypeSlug[], ctx: GameContext): DefenseGroup[] {
  const gen = ctx.game.generation;
  const chart = ctx.data.typeChart;
  const attackers = typesInGen(chart, gen);
  return DEFENSE_MULTIPLIERS.map((multiplier) => ({
    multiplier,
    types: attackers.filter(
      (attacker) => effectiveness(chart, gen, attacker, types) === multiplier,
    ),
  })).filter((group) => group.types.length > 0);
}

export function formatMultiplier(multiplier: number): string {
  if (multiplier === 0.5) return '×½';
  if (multiplier === 0.25) return '×¼';
  return `×${multiplier}`;
}

// ---------------------------------------------------------------------------------------------
// Abilities, stats, measurements
// ---------------------------------------------------------------------------------------------

export interface AbilityInfo {
  readonly id: number;
  readonly name: string;
  readonly effect: string;
  readonly hidden: boolean;
}

export function abilityList(slots: AbilitySlots, ctx: GameContext): AbilityInfo[] {
  const ordered: [number | null, boolean][] = [
    [slots.primary, false],
    [slots.secondary, false],
    [slots.hidden, true],
  ];
  const seen = new Set<number>();
  return ordered.flatMap(([id, hidden]) => {
    if (id === null || seen.has(id)) return [];
    seen.add(id);
    const ability = ctx.data.abilities.get(id);
    return ability ? [{ id, name: ability.name, effect: ability.shortEffect, hidden }] : [];
  });
}

export function statRecord(stats: StatTuple): Record<StatKey, number> {
  const [hp, atk, def, spa, spd, spe] = stats;
  return { hp, atk, def, spa, spd, spe };
}

/** Decimetres → "2.1 m". */
export function formatHeight(dm: number): string {
  return `${(dm / 10).toFixed(1)} m`;
}

/** Hectograms → "95.0 kg". */
export function formatWeight(hg: number): string {
  return `${(hg / 10).toFixed(1)} kg`;
}

// ---------------------------------------------------------------------------------------------
// Moves learnable in the game
// ---------------------------------------------------------------------------------------------

const poolMovesCache = new WeakMap<GameContext, readonly Move[]>();

/**
 * Every move some Pokémon can learn in the game, sorted by name. The union of the shard's
 * learnsets equals the union of `learnableMoves` over the pool (pre-evolutions are in the shard
 * too) at a fraction of the cost. Memoised per game context.
 */
export function poolMoves(ctx: GameContext): readonly Move[] {
  const cached = poolMovesCache.get(ctx);
  if (cached) return cached;
  const ids = new Set<number>();
  for (const learnset of Object.values(ctx.shard.learnsets)) {
    for (const [id] of learnset.levelUp) ids.add(id);
    for (const list of [learnset.machine, learnset.egg, learnset.tutor, learnset.other]) {
      for (const id of list) ids.add(id);
    }
  }
  const moves = [...ids]
    .flatMap((id) => {
      const move = ctx.data.moves.get(id);
      return move ? [move] : [];
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'en'));
  poolMovesCache.set(ctx, moves);
  return moves;
}
