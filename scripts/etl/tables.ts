/**
 * Row schemas for every upstream table the ETL reads. Only the columns used by the transforms
 * are declared; unknown columns are stripped, missing or retyped ones fail the build.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { z } from 'zod';

import { col, parseCsv } from './csv.ts';

const { int, intOrNull, bool, text, textOrNull } = col;

const languageRow = { local_language_id: int } as const;

export const TABLE_SCHEMAS = {
  version_groups: z.object({ id: int, identifier: text, generation_id: int, order: int }),
  versions: z.object({ id: int, version_group_id: int, identifier: text }),
  version_names: z.object({ version_id: int, ...languageRow, name: text }),
  pokedexes: z.object({ id: int, identifier: text, is_main_series: bool }),
  pokedex_version_groups: z.object({ pokedex_id: int, version_group_id: int }),
  pokedex_prose: z.object({ pokedex_id: int, ...languageRow, name: textOrNull }),
  pokemon_dex_numbers: z.object({ species_id: int, pokedex_id: int, pokedex_number: int }),
  pokemon_moves: z.object({
    pokemon_id: int,
    version_group_id: int,
    move_id: int,
    pokemon_move_method_id: int,
    level: intOrNull,
  }),
  pokemon: z.object({
    id: int,
    identifier: text,
    species_id: int,
    height: int,
    weight: int,
    is_default: bool,
  }),
  pokemon_species: z.object({
    id: int,
    identifier: text,
    generation_id: int,
    evolves_from_species_id: intOrNull,
    evolution_chain_id: intOrNull,
    color_id: int,
    gender_rate: int,
    is_baby: bool,
    is_legendary: bool,
    is_mythical: bool,
  }),
  pokemon_species_names: z.object({
    pokemon_species_id: int,
    ...languageRow,
    name: textOrNull,
    genus: textOrNull,
  }),
  pokemon_species_flavor_text: z.object({
    species_id: int,
    version_id: int,
    language_id: int,
    flavor_text: text,
  }),
  pokemon_forms: z.object({
    id: int,
    identifier: text,
    pokemon_id: int,
    introduced_in_version_group_id: int,
    is_default: bool,
    is_battle_only: bool,
    is_mega: bool,
    form_order: int,
  }),
  pokemon_form_names: z.object({
    pokemon_form_id: int,
    ...languageRow,
    form_name: textOrNull,
    pokemon_name: textOrNull,
  }),
  pokemon_colors: z.object({ id: int, identifier: text }),
  pokemon_types: z.object({ pokemon_id: int, type_id: int, slot: int }),
  pokemon_types_past: z.object({ pokemon_id: int, generation_id: int, type_id: int, slot: int }),
  pokemon_stats: z.object({ pokemon_id: int, stat_id: int, base_stat: int }),
  pokemon_stats_past: z.object({
    pokemon_id: int,
    generation_id: int,
    stat_id: int,
    base_stat: int,
  }),
  pokemon_abilities: z.object({ pokemon_id: int, ability_id: int, slot: int }),
  pokemon_abilities_past: z.object({
    pokemon_id: int,
    generation_id: int,
    ability_id: intOrNull,
    slot: int,
  }),
  abilities: z.object({ id: int, identifier: text, generation_id: int, is_main_series: bool }),
  ability_names: z.object({ ability_id: int, ...languageRow, name: text }),
  ability_prose: z.object({ ability_id: int, ...languageRow, short_effect: textOrNull }),
  moves: z.object({
    id: int,
    identifier: text,
    generation_id: int,
    type_id: int,
    power: intOrNull,
    pp: intOrNull,
    accuracy: intOrNull,
    priority: int,
    damage_class_id: int,
    effect_id: intOrNull,
    effect_chance: intOrNull,
  }),
  move_names: z.object({ move_id: int, ...languageRow, name: text }),
  move_effect_prose: z.object({ move_effect_id: int, ...languageRow, short_effect: textOrNull }),
  move_changelog: z.object({
    move_id: int,
    changed_in_version_group_id: int,
    type_id: intOrNull,
    power: intOrNull,
    pp: intOrNull,
    accuracy: intOrNull,
  }),
  types: z.object({ id: int, identifier: text, generation_id: int }),
  type_names: z.object({ type_id: int, ...languageRow, name: text }),
  type_efficacy: z.object({ damage_type_id: int, target_type_id: int, damage_factor: int }),
  type_efficacy_past: z.object({
    damage_type_id: int,
    target_type_id: int,
    damage_factor: int,
    generation_id: int,
  }),
  items: z.object({ id: int, identifier: text, category_id: int }),
  item_names: z.object({ item_id: int, ...languageRow, name: text }),
  item_prose: z.object({ item_id: int, ...languageRow, short_effect: textOrNull }),
  item_game_indices: z.object({ item_id: int, generation_id: int }),
} as const;

export type TableName = keyof typeof TABLE_SCHEMAS;
export type Row<T extends TableName> = z.output<(typeof TABLE_SCHEMAS)[T]>;
export type Tables = { readonly [T in TableName]: readonly Row<T>[] };

export const TABLE_NAMES = Object.keys(TABLE_SCHEMAS) as TableName[];

/** Reads and parses `<dir>/<table>.csv` with the given row schema. */
export async function readTable<O>(dir: string, table: string, schema: z.ZodType<O>): Promise<O[]> {
  return parseCsv(await readFile(path.join(dir, `${table}.csv`), 'utf8'), schema, table);
}

/** Reads and parses every table from a directory of CSV files. */
export async function loadTables(dir: string): Promise<Tables> {
  const entries = await Promise.all(
    Object.entries(TABLE_SCHEMAS).map(
      async ([table, schema]) => [table, await readTable<unknown>(dir, table, schema)] as const,
    ),
  );
  // Object.fromEntries cannot express the per-key correlation between a table name and its
  // row type; each entry was parsed with that table's own schema, so the shape holds.
  return Object.fromEntries(entries) as unknown as Tables;
}
