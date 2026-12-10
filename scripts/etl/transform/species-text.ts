/** species-text.json: genus and the latest English Pokédex entry per species (lazy-loaded). */
import type { SpeciesTextFile } from '../../../src/data/schema.ts';
import { ENGLISH } from '../config.ts';
import type { Row, Tables } from '../tables.ts';
import { normalizeWhitespace } from '../text.ts';
import { must } from '../util.ts';

type FlavorRow = Row<'pokemon_species_flavor_text'>;

/**
 * Picks each species' most recent English entry: highest version-group `order`, ties (paired
 * versions such as Scarlet/Violet) broken by the lower version id.
 */
export function latestFlavorText(
  rows: readonly FlavorRow[],
  versionOrder: ReadonlyMap<number, number>,
): Map<number, string> {
  const best = new Map<number, FlavorRow>();
  const rank = (row: FlavorRow) => must(versionOrder, row.version_id, 'version');
  for (const row of rows) {
    if (row.language_id !== ENGLISH) continue;
    const current = best.get(row.species_id);
    const newer =
      current === undefined ||
      rank(row) > rank(current) ||
      (rank(row) === rank(current) && row.version_id < current.version_id);
    if (newer) best.set(row.species_id, row);
  }
  return new Map(
    [...best].map(([species, row]) => [species, normalizeWhitespace(row.flavor_text)]),
  );
}

export function buildSpeciesText(t: Tables): SpeciesTextFile['species'] {
  const groupOrder = new Map(t.version_groups.map((vg) => [vg.id, vg.order]));
  const versionOrder = new Map(
    t.versions.map((v) => [v.id, must(groupOrder, v.version_group_id, 'version group')]),
  );
  const flavor = latestFlavorText(t.pokemon_species_flavor_text, versionOrder);
  const genus = new Map(
    t.pokemon_species_names
      .filter((r) => r.local_language_id === ENGLISH)
      .map((r) => [r.pokemon_species_id, r.genus ?? '']),
  );
  const species: SpeciesTextFile['species'] = {};
  for (const { id } of [...t.pokemon_species].sort((a, b) => a.id - b.id)) {
    species[String(id)] = { genus: genus.get(id) ?? '', flavorText: flavor.get(id) ?? '' };
  }
  return species;
}
