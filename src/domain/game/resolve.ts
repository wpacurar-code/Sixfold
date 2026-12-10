import type {
  AbilitySlots,
  Game,
  Move,
  MoveCategory,
  PokemonEntry,
  StatTuple,
  TypeSlug,
  Types,
} from '@/data/schema';
import { notImplemented } from '@/lib/invariant';

export interface ResolvedPokemon {
  readonly entry: PokemonEntry;
  /** Typing as of the game's generation (applies `pastTypes`). */
  readonly types: Types;
  /** Base stats as of the game's generation (applies `pastStats`). */
  readonly stats: StatTuple;
  /** Abilities as of the game's generation; all `null` when the game has no abilities. */
  readonly abilities: AbilitySlots;
}

export interface ResolvedMove {
  readonly move: Move;
  readonly type: TypeSlug;
  /** Pre-split games derive the category from the move's type. */
  readonly category: MoveCategory;
  readonly power: number | null;
  readonly accuracy: number | null;
  readonly pp: number | null;
}

export function resolvePokemon(_entry: PokemonEntry, _game: Game): ResolvedPokemon {
  return notImplemented('resolvePokemon');
}

export function resolveMove(_move: Move, _game: Game): ResolvedMove {
  return notImplemented('resolveMove');
}
