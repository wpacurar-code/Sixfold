/**
 * Schema-valid payloads for every file in `public/data`, built from the shared fixture dataset
 * (`src/test/fixtures/data.ts`). Paths carry fake content hashes, like the ETL output, so tests
 * prove that files are resolved through the manifest rather than by well-known names.
 */
import {
  DATA_SCHEMA_VERSION,
  type AbilitiesFile,
  type GameShard,
  type GamesFile,
  type ItemsFile,
  type Manifest,
  type MovesFile,
  type PokemonFile,
  type SpeciesTextFile,
  type TypeChartFile,
} from '@/data/schema';
import { FIXTURE_GAME_SLUGS, fixtureFiles, fixtureShards } from '@/test/fixtures/data';

export const fixtureGamesFile: GamesFile = {
  schemaVersion: DATA_SCHEMA_VERSION,
  games: [...fixtureFiles.games],
};
export const fixturePokemonFile: PokemonFile = {
  schemaVersion: DATA_SCHEMA_VERSION,
  pokemon: [...fixtureFiles.pokemon],
};
export const fixtureMovesFile: MovesFile = {
  schemaVersion: DATA_SCHEMA_VERSION,
  moves: [...fixtureFiles.moves],
};
export const fixtureAbilitiesFile: AbilitiesFile = {
  schemaVersion: DATA_SCHEMA_VERSION,
  abilities: [...fixtureFiles.abilities],
};
export const fixtureItemsFile: ItemsFile = {
  schemaVersion: DATA_SCHEMA_VERSION,
  items: [...fixtureFiles.items],
};
export const fixtureTypeChartFile: TypeChartFile = fixtureFiles.typeChart;

export const fixtureSpeciesTextFile: SpeciesTextFile = {
  schemaVersion: DATA_SCHEMA_VERSION,
  species: {
    '445': {
      genus: 'Mach Pokémon',
      flavorText:
        'It flies at speeds equal to a jet fighter plane. It never allows its prey to escape.',
    },
  },
};

const shardPath = (slug: string) =>
  `vg/${slug}.0000${slug.length.toString(16).padStart(4, '0')}.json`;

export const fixtureManifest: Manifest = {
  schemaVersion: DATA_SCHEMA_VERSION,
  source: {
    repo: 'PokeAPI/pokeapi',
    sha: '0123456789abcdef0123456789abcdef01234567',
    committedAt: '2026-12-01T00:00:00Z',
  },
  files: {
    games: 'games.1a2b3c4d.json',
    pokemon: 'pokemon.2b3c4d5e.json',
    moves: 'moves.3c4d5e6f.json',
    abilities: 'abilities.4d5e6f70.json',
    items: 'items.5e6f7081.json',
    typeChart: 'type-chart.6f708192.json',
    speciesText: 'species-text.708192a3.json',
  },
  shards: Object.fromEntries(FIXTURE_GAME_SLUGS.map((slug) => [slug, shardPath(slug)])),
};

/** Served path (relative to `/data/`) → JSON body. */
export function fixtureFileMap(): Map<string, unknown> {
  const { files } = fixtureManifest;
  const map = new Map<string, unknown>([
    ['manifest.json', fixtureManifest],
    [files.games, fixtureGamesFile],
    [files.pokemon, fixturePokemonFile],
    [files.moves, fixtureMovesFile],
    [files.abilities, fixtureAbilitiesFile],
    [files.items, fixtureItemsFile],
    [files.typeChart, fixtureTypeChartFile],
    [files.speciesText, fixtureSpeciesTextFile],
  ]);
  for (const slug of FIXTURE_GAME_SLUGS) {
    const shard: GameShard = fixtureShards[slug];
    map.set(shardPath(slug), shard);
  }
  return map;
}
