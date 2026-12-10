/**
 * Move options for the move pickers: the Pokémon's learnable moves resolved for the game, with
 * a short "how it is learnt" label, plus sorting and search scoring. Pure; the option list is
 * memoised per game context and Pokémon, so reopening a picker costs nothing.
 */
import { TYPE_SLUGS, type TypeSlug } from '@/data/schema';
import {
  learnableMoves,
  resolveMove,
  type GameContext,
  type LearnSource,
  type ResolvedMove,
} from '@/domain';

export interface MoveOption {
  readonly id: number;
  readonly name: string;
  readonly resolved: ResolvedMove;
  /** Short learn-method label, e.g. "Lv. 42", "TM", "Egg", "via Gible". */
  readonly learnLabel: string;
  /** Longer description of every way the move is learnt (for titles and screen readers). */
  readonly learnDetail: string;
}

export type MoveSort = 'name' | 'power' | 'type';

export const MOVE_SORTS: readonly { readonly value: MoveSort; readonly label: string }[] = [
  { value: 'name', label: 'Name' },
  { value: 'power', label: 'Power' },
  { value: 'type', label: 'Type' },
];

const METHOD_LABEL: Readonly<Record<LearnSource['method'], string>> = {
  'level-up': 'Level',
  machine: 'TM',
  egg: 'Egg',
  tutor: 'Tutor',
  other: 'Other',
};

/** Own sources rank before inherited ones; then level-up, TM, tutor, egg, other. */
const METHOD_RANK: Readonly<Record<LearnSource['method'], number>> = {
  'level-up': 0,
  machine: 1,
  tutor: 2,
  egg: 3,
  other: 4,
};

const levelText = (level: number | null): string =>
  level === null || level <= 0 ? 'Evo.' : `Lv. ${level}`;

function sourceText(source: LearnSource): string {
  return source.method === 'level-up' ? levelText(source.level) : METHOD_LABEL[source.method];
}

/** The most useful single source: own before inherited, then by method, then lowest level. */
export function primarySource(sources: readonly LearnSource[]): LearnSource | undefined {
  return sources.toSorted(
    (a, b) =>
      Number(a.via !== null) - Number(b.via !== null) ||
      METHOD_RANK[a.method] - METHOD_RANK[b.method] ||
      (a.level ?? 0) - (b.level ?? 0),
  )[0];
}

/** "Lv. 42", "TM", "Egg", "via Gible"… */
export function learnLabel(sources: readonly LearnSource[], ctx: GameContext): string {
  const source = primarySource(sources);
  if (!source) return '';
  if (source.via !== null) {
    return `via ${ctx.data.pokemon.get(source.via)?.name ?? 'pre-evolution'}`;
  }
  return sourceText(source);
}

/** Every distinct way the move is learnt, e.g. "Lv. 1, TM, via Gible (Egg)". */
export function learnDetail(sources: readonly LearnSource[], ctx: GameContext): string {
  const parts = sources.map((source) => {
    const text = sourceText(source);
    if (source.via === null) return text;
    return `via ${ctx.data.pokemon.get(source.via)?.name ?? 'pre-evolution'} (${text})`;
  });
  return [...new Set(parts)].join(', ');
}

const optionCache = new WeakMap<GameContext, Map<number, readonly MoveOption[]>>();

/** Learnable moves of `pokemonId` in the game, resolved, sorted by name. Memoised. */
export function moveOptions(pokemonId: number, ctx: GameContext): readonly MoveOption[] {
  let perGame = optionCache.get(ctx);
  if (!perGame) {
    perGame = new Map();
    optionCache.set(ctx, perGame);
  }
  const cached = perGame.get(pokemonId);
  if (cached) return cached;
  const options = learnableMoves(pokemonId, ctx).flatMap((learnable): MoveOption[] => {
    const move = ctx.data.moves.get(learnable.moveId);
    if (!move) return [];
    return [
      {
        id: move.id,
        name: move.name,
        resolved: resolveMove(move, ctx.game),
        learnLabel: learnLabel(learnable.sources, ctx),
        learnDetail: learnDetail(learnable.sources, ctx),
      },
    ];
  });
  perGame.set(pokemonId, options);
  return options;
}

const typeIndex = (type: TypeSlug): number => TYPE_SLUGS.indexOf(type);
const byName = (a: MoveOption, b: MoveOption) => a.name.localeCompare(b.name, 'en');

/**
 * Sorted copy. Power: strongest first, variable-power and status moves last. Type: canonical
 * type order, then damaging before status, then name.
 */
export function sortMoves(options: readonly MoveOption[], sort: MoveSort): MoveOption[] {
  switch (sort) {
    case 'name':
      return options.toSorted(byName);
    case 'power':
      return options.toSorted(
        (a, b) => (b.resolved.power ?? -1) - (a.resolved.power ?? -1) || byName(a, b),
      );
    case 'type':
      return options.toSorted(
        (a, b) =>
          typeIndex(a.resolved.type) - typeIndex(b.resolved.type) ||
          Number(a.resolved.category === 'status') - Number(b.resolved.category === 'status') ||
          byName(a, b),
      );
  }
}
