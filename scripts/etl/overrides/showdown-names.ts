/**
 * Pokémon Showdown species names that the heuristic in `transform/showdown.ts` gets wrong.
 * Source: Showdown's `data/pokedex.ts` (https://github.com/smogon/pokemon-showdown), accessed
 * 2026-12-10. The importer matches by normalised id, so near-misses are tolerated; only names
 * that would normalise differently need an entry. Names must stay unique across pokemon.json
 * (checked by the invariants), so ability-only variants Showdown does not distinguish
 * (Own Tempo Rockruff, Power Construct Zygarde) keep their heuristic names.
 */
export const SHOWDOWN_NAME_OVERRIDES: Readonly<Record<string, string>> = {
  'nidoran-f': 'Nidoran-F',
  'nidoran-m': 'Nidoran-M',
  'necrozma-dusk': 'Necrozma-Dusk-Mane',
  'necrozma-dawn': 'Necrozma-Dawn-Wings',
  'oricorio-pau': "Oricorio-Pa'u",
  'zygarde-10': 'Zygarde-10%',
  'greninja-battle-bond': 'Greninja-Bond',
  'pikachu-phd': 'Pikachu-PhD',
  'maushold-family-of-three': 'Maushold',
  'maushold-family-of-four': 'Maushold-Four',
};

/**
 * Form tokens Showdown omits: `tauros-paldea-combat-breed` → `Tauros-Paldea-Combat`,
 * `pikachu-original-cap` → `Pikachu-Original`, `ogerpon-wellspring-mask` → `Ogerpon-Wellspring`,
 * `squawkabilly-blue-plumage` → `Squawkabilly-Blue`.
 */
export const SHOWDOWN_DROPPED_TOKENS: ReadonlySet<string> = new Set([
  'breed',
  'cap',
  'mask',
  'plumage',
]);

/** Form tokens Showdown abbreviates: `indeedee-female` → `Indeedee-F`. */
export const SHOWDOWN_TOKEN_RENAMES: Readonly<Record<string, string>> = {
  female: 'F',
  male: 'M',
};
