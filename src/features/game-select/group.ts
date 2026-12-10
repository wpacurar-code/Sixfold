import type { Game } from '@/data/schema';

export interface GenerationGroup {
  generation: number;
  label: string;
  games: readonly Game[];
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'] as const;

export function generationLabel(generation: number): string {
  return `Generation ${ROMAN[generation] ?? String(generation)}`;
}

/**
 * Split games into National mode and per-generation groups, newest generation first (most
 * people build for recent games), games in release order within a generation.
 */
export function groupGames(games: readonly Game[]): {
  national: Game | undefined;
  generations: readonly GenerationGroup[];
} {
  const byGeneration = new Map<number, Game[]>();
  let national: Game | undefined;
  for (const game of games) {
    if (game.kind === 'national') {
      national = game;
      continue;
    }
    const list = byGeneration.get(game.generation) ?? [];
    list.push(game);
    byGeneration.set(game.generation, list);
  }
  const generations = [...byGeneration.entries()]
    .sort(([a], [b]) => b - a)
    .map(([generation, list]) => ({
      generation,
      label: generationLabel(generation),
      games: list.toSorted((a, b) => a.order - b.order),
    }));
  return { national, generations };
}

/** Sensible default for a new team: the newest mainline game with complete data. */
export function defaultGame(games: readonly Game[]): Game | undefined {
  const mainline = games.filter((game) => game.kind === 'game' && !game.limitedData);
  return mainline.toSorted((a, b) => b.order - a.order)[0] ?? games[0];
}
