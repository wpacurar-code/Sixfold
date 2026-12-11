/**
 * The committed `public/data` (the real ETL output), resolved through `manifest.json` like the
 * app does, for domain tests that need upstream facts the hand-written fixture cannot capture.
 * Files are loaded lazily per test file and validated against the data contract.
 */
import {
  AbilitiesFileSchema,
  GameShardSchema,
  GamesFileSchema,
  ItemsFileSchema,
  ManifestSchema,
  MovesFileSchema,
  PokemonFileSchema,
  TypeChartFileSchema,
  type PokemonEntry,
} from '@/data/schema';
import { createDataset, createGameContext, type Dataset, type GameContext } from '@/domain/context';

const files = import.meta.glob<unknown>('/public/data/**/*.json', { import: 'default' });

async function load(relative: string): Promise<unknown> {
  const loader = files[`/public/data/${relative}`];
  if (!loader) throw new Error(`public/data/${relative} is missing; run npm run data:build`);
  return loader();
}

let manifest: Promise<ReturnType<typeof ManifestSchema.parse>> | undefined;
const loadManifest = () =>
  (manifest ??= load('manifest.json').then((m) => ManifestSchema.parse(m)));

let dataset: Promise<Dataset> | undefined;

/** Global files of the committed data as a `Dataset`. */
export function realDataset(): Promise<Dataset> {
  dataset ??= loadManifest().then(async ({ files: f }) => {
    const [games, pokemon, moves, abilities, items, typeChart] = await Promise.all([
      load(f.games).then((x) => GamesFileSchema.parse(x)),
      load(f.pokemon).then((x) => PokemonFileSchema.parse(x)),
      load(f.moves).then((x) => MovesFileSchema.parse(x)),
      load(f.abilities).then((x) => AbilitiesFileSchema.parse(x)),
      load(f.items).then((x) => ItemsFileSchema.parse(x)),
      load(f.typeChart).then((x) => TypeChartFileSchema.parse(x)),
    ]);
    return createDataset({
      games: games.games,
      pokemon: pokemon.pokemon,
      moves: moves.moves,
      abilities: abilities.abilities,
      items: items.items,
      typeChart,
    });
  });
  return dataset;
}

/** `GameContext` for one game of the committed data. */
export async function realContext(gameSlug: string): Promise<GameContext> {
  const [data, { shards }] = await Promise.all([realDataset(), loadManifest()]);
  const game = data.games.get(gameSlug);
  const shardFile = shards[gameSlug];
  if (!game || shardFile === undefined) throw new Error(`No game "${gameSlug}" in public/data`);
  const shard = GameShardSchema.parse(await load(shardFile));
  return createGameContext(data, game, shard);
}

/** A Pokémon of the committed data by slug; throws when missing. */
export function realPokemon(data: Dataset, slug: string): PokemonEntry {
  const entry = [...data.pokemon.values()].find((p) => p.slug === slug);
  if (!entry) throw new Error(`No Pokémon "${slug}" in public/data`);
  return entry;
}

/** A move id of the committed data by slug; throws when missing. */
export function realMoveId(data: Dataset, slug: string): number {
  const move = [...data.moves.values()].find((m) => m.slug === slug);
  if (!move) throw new Error(`No move "${slug}" in public/data`);
  return move.id;
}
