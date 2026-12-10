/**
 * Lookup structures shared by every domain function. Built once per loaded dataset/game and
 * passed explicitly — the domain layer never fetches or caches on its own.
 */
import type {
  Ability,
  Game,
  GameShard,
  Item,
  Move,
  PokemonEntry,
  TypeChartFile,
} from '@/data/schema';

export interface Dataset {
  readonly games: ReadonlyMap<string, Game>;
  readonly pokemon: ReadonlyMap<number, PokemonEntry>;
  /** Species id → its default-form pokemon id. */
  readonly defaultFormBySpecies: ReadonlyMap<number, number>;
  readonly moves: ReadonlyMap<number, Move>;
  readonly abilities: ReadonlyMap<number, Ability>;
  readonly items: ReadonlyMap<number, Item>;
  readonly typeChart: TypeChartFile;
}

export interface GameContext {
  readonly game: Game;
  readonly data: Dataset;
  readonly shard: GameShard;
}

export interface DatasetFiles {
  games: readonly Game[];
  pokemon: readonly PokemonEntry[];
  moves: readonly Move[];
  abilities: readonly Ability[];
  items: readonly Item[];
  typeChart: TypeChartFile;
}

const byId = <T extends { id: number }>(rows: readonly T[]): ReadonlyMap<number, T> =>
  new Map(rows.map((row) => [row.id, row]));

export function createDataset(files: DatasetFiles): Dataset {
  const defaultFormBySpecies = new Map<number, number>();
  for (const p of files.pokemon) {
    if (p.isDefault) defaultFormBySpecies.set(p.speciesId, p.id);
  }
  return {
    games: new Map(files.games.map((g) => [g.slug, g])),
    pokemon: byId(files.pokemon),
    defaultFormBySpecies,
    moves: byId(files.moves),
    abilities: byId(files.abilities),
    items: byId(files.items),
    typeChart: files.typeChart,
  };
}

export function createGameContext(data: Dataset, game: Game, shard: GameShard): GameContext {
  if (shard.game !== game.slug) {
    throw new Error(`Shard "${shard.game}" does not belong to game "${game.slug}"`);
  }
  return { game, data, shard };
}
