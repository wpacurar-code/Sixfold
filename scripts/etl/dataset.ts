/**
 * Assembles every output file from the parsed upstream tables and validates each one against
 * the data contract (`src/data/schema.ts`). Pure: no I/O.
 */
import { z } from 'zod';

import {
  AbilitiesFileSchema,
  DATA_SCHEMA_VERSION,
  GameShardSchema,
  GamesFileSchema,
  ItemsFileSchema,
  MovesFileSchema,
  PokemonFileSchema,
  SpeciesTextFileSchema,
  TypeChartFileSchema,
  type AbilitiesFile,
  type GameShard,
  type GamesFile,
  type ItemsFile,
  type MovesFile,
  type PokemonFile,
  type SpeciesTextFile,
  type TypeChartFile,
} from '../../src/data/schema.ts';
import type { Tables } from './tables.ts';
import { buildAbilities } from './transform/abilities.ts';
import { buildGames, NATIONAL_SLUG } from './transform/games.ts';
import { buildItems, itemsForGame } from './transform/items.ts';
import { indexLearnsets } from './transform/learnsets.ts';
import { buildMoves } from './transform/moves.ts';
import { buildPokemon } from './transform/pokemon.ts';
import { buildGamePool, buildNationalPool, type PoolContext } from './transform/pools.ts';
import { buildSpeciesText } from './transform/species-text.ts';
import { buildTypeChart, typeSlugResolver } from './transform/type-chart.ts';
import { must } from './util.ts';
import type { EtlWarning } from './warnings.ts';

export interface Dataset {
  readonly games: GamesFile;
  readonly pokemon: PokemonFile;
  readonly moves: MovesFile;
  readonly abilities: AbilitiesFile;
  readonly items: ItemsFile;
  readonly typeChart: TypeChartFile;
  readonly speciesText: SpeciesTextFile;
  /** One shard per game, in `games` order. */
  readonly shards: readonly GameShard[];
  readonly warnings: readonly EtlWarning[];
}

export class ValidationError extends Error {
  override name = 'ValidationError';
}

/** Parses `value` with `schema`, failing with a readable, labelled error. */
export function validated<S extends z.ZodType>(
  schema: S,
  value: unknown,
  label: string,
): z.output<S> {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new ValidationError(
      `${label} violates the data contract:\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}

export function buildDataset(t: Tables): Dataset {
  const schemaVersion = DATA_SCHEMA_VERSION;
  const typeSlug = typeSlugResolver(t);
  const { defs, gameOrderOf } = buildGames(t);
  const vgById = new Map(t.version_groups.map((vg) => [vg.id, vg]));
  const rawOrderOf = (id: number) => must(vgById, id, 'version group').order;
  const generationOfVersionGroup = (id: number) => must(vgById, id, 'version group').generation_id;

  const pokemonBuild = buildPokemon(t, { typeSlug, gameOrderOf, generationOfVersionGroup });
  const moves = buildMoves(t, rawOrderOf, typeSlug);
  const pokemonById = new Map(pokemonBuild.entries.map((p) => [p.id, p]));
  const items = buildItems(t, {
    formForItem: pokemonBuild.formForItem,
    generationOfPokemon: (id) => must(pokemonBuild.generationOf, id, 'pokemon generation'),
    extraItemIds: new Set(pokemonBuild.formForItem.keys()),
    formItemEffect: (id) => {
      const form = must(pokemonById, id, 'pokemon');
      return `Held: Allows ${form.name} to Mega Evolve into ${form.displayName}.`;
    },
  });

  const pokedexById = new Map(t.pokedexes.map((d) => [d.id, d.identifier]));
  const poolContext: PoolContext = {
    eligible: pokemonBuild.entries.filter((p) => !p.battleOnly),
    learnsets: indexLearnsets(t.pokemon_moves, new Set(moves.map((m) => m.id))),
    dexNumbers: t.pokemon_dex_numbers,
    pokedexSlug: (id) => must(pokedexById, id, 'pokedex'),
    versionGroupsNewestFirst: [...t.version_groups].sort((a, b) => b.order - a.order),
  };

  const warnings = [...pokemonBuild.warnings];
  const shards = defs.map((def) => {
    const result =
      def.game.slug === NATIONAL_SLUG
        ? buildNationalPool(poolContext)
        : buildGamePool(def, poolContext);
    warnings.push(...result.warnings);
    const shardItems = itemsForGame(
      items,
      def.game,
      (id) => must(pokemonById, id, 'pokemon').introducedOrder,
      (id) => must(pokemonById, id, 'pokemon').formKind,
    );
    return validated(
      GameShardSchema,
      {
        schemaVersion,
        game: def.game.slug,
        pool: result.pool,
        learnsets: result.learnsets,
        items: shardItems,
      },
      `vg/${def.game.slug}`,
    );
  });

  return {
    games: validated(GamesFileSchema, { schemaVersion, games: defs.map((d) => d.game) }, 'games'),
    pokemon: validated(
      PokemonFileSchema,
      { schemaVersion, pokemon: pokemonBuild.entries },
      'pokemon',
    ),
    moves: validated(MovesFileSchema, { schemaVersion, moves }, 'moves'),
    abilities: validated(
      AbilitiesFileSchema,
      { schemaVersion, abilities: buildAbilities(t) },
      'abilities',
    ),
    items: validated(ItemsFileSchema, { schemaVersion, items }, 'items'),
    typeChart: validated(
      TypeChartFileSchema,
      { schemaVersion, ...buildTypeChart(t, typeSlug) },
      'type-chart',
    ),
    speciesText: validated(
      SpeciesTextFileSchema,
      { schemaVersion, species: buildSpeciesText(t) },
      'species-text',
    ),
    shards,
    warnings,
  };
}
