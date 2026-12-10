/**
 * `npm run data:validate` — offline check of the committed `public/data`: loads every file via
 * the manifest, validates it against the data contract and runs the snapshot invariants.
 * Exits non-zero on any failure.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import {
  AbilitiesFileSchema,
  GameShardSchema,
  GamesFileSchema,
  ItemsFileSchema,
  ManifestSchema,
  MovesFileSchema,
  PokemonFileSchema,
  SpeciesTextFileSchema,
  TypeChartFileSchema,
  type Manifest,
} from '../../src/data/schema.ts';
import { OUTPUT_DIR } from './config.ts';
import { validated } from './dataset.ts';
import { checkInvariants, type DataBundle } from './invariants.ts';

export interface LoadedData {
  readonly manifest: Manifest;
  readonly bundle: DataBundle;
}

async function readJson(dir: string, relative: string): Promise<unknown> {
  return JSON.parse(await readFile(path.join(dir, ...relative.split('/')), 'utf8'));
}

/** Loads and schema-validates the dataset referenced by `<dir>/manifest.json`. */
export async function loadCommittedData(dir: string): Promise<LoadedData> {
  const manifest = validated(ManifestSchema, await readJson(dir, 'manifest.json'), 'manifest');
  const load = async <S extends Parameters<typeof validated>[0]>(schema: S, file: string) =>
    validated(schema, await readJson(dir, file), file);
  const { files } = manifest;
  const shards = await Promise.all(
    Object.values(manifest.shards).map((file) => load(GameShardSchema, file)),
  );
  return {
    manifest,
    bundle: {
      games: await load(GamesFileSchema, files.games),
      pokemon: await load(PokemonFileSchema, files.pokemon),
      moves: await load(MovesFileSchema, files.moves),
      abilities: await load(AbilitiesFileSchema, files.abilities),
      items: await load(ItemsFileSchema, files.items),
      typeChart: await load(TypeChartFileSchema, files.typeChart),
      speciesText: await load(SpeciesTextFileSchema, files.speciesText),
      shards,
    },
  };
}

async function main(): Promise<void> {
  const { manifest, bundle } = await loadCommittedData(OUTPUT_DIR);
  const failures = checkInvariants(bundle);
  if (failures.length > 0) {
    console.error(`data:validate failed (${String(failures.length)}):`);
    for (const failure of failures) console.error(`  - ${failure}`);
    process.exitCode = 1;
    return;
  }
  console.log(
    `data:validate ok — ${String(Object.keys(manifest.shards).length)} shards, ` +
      `${String(bundle.pokemon.pokemon.length)} Pokémon, source ${manifest.source.sha.slice(0, 12)}`,
  );
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
}
