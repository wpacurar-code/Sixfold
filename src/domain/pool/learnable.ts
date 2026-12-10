import type { GameContext } from '@/domain/context';
import { notImplemented } from '@/lib/invariant';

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

/**
 * Moves the Pokémon can know in this game: its own learnset (falling back to its default
 * form when the form has none) plus everything its pre-evolutions can learn.
 * Sorted by move name.
 */
export function learnableMoves(_pokemonId: number, _ctx: GameContext): LearnableMove[] {
  return notImplemented('learnableMoves');
}
