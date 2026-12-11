/**
 * Pre-evolution forms PokeAPI does not encode.
 *
 * Upstream links evolutions by species (`pokemon_species.evolves_from_species_id`), so a
 * Pokémon's pre-evolution form is derived in `transform/forms.ts#findPreEvolutionForm`: the
 * pre-evolution species' form with the same regional token, else its default form. That is
 * wrong for evolutions which only exist from a regional form but are default forms themselves:
 * they would inherit the moves of the wrong pre-evolution (Clodsire learning Johto Wooper's Ice
 * Beam in Scarlet & Violet). Keyed by evolved Pokémon slug → pre-evolution Pokémon slug, or
 * `null` when the Pokémon cannot be obtained by evolution at all.
 *
 * Sources: Bulbapedia, "Regional form" (§ Regional evolutions) and each Pokémon's page.
 * - Galar (Sword & Shield): Obstagoon ← Galarian Linoone, Perrserker ← Galarian Meowth,
 *   Cursola ← Galarian Corsola, Sirfetch'd ← Galarian Farfetch'd, Mr. Rime ← Galarian
 *   Mr. Mime, Runerigus ← Galarian Yamask.
 * - Hisui (Legends: Arceus): Overqwil ← Hisuian Qwilfish, Sneasler ← Hisuian Sneasel,
 *   Basculegion (both forms) ← White-Striped Basculin.
 * - Paldea (Scarlet & Violet): Clodsire ← Paldean Wooper.
 * - Bloodmoon Ursaluna (The Teal Mask) is a distinct form that never evolves from Ursaring.
 */
export const PRE_EVOLUTION_FORMS: Readonly<Record<string, string | null>> = {
  obstagoon: 'linoone-galar',
  perrserker: 'meowth-galar',
  cursola: 'corsola-galar',
  sirfetchd: 'farfetchd-galar',
  'mr-rime': 'mr-mime-galar',
  runerigus: 'yamask-galar',
  overqwil: 'qwilfish-hisui',
  sneasler: 'sneasel-hisui',
  'basculegion-male': 'basculin-white-striped',
  'basculegion-female': 'basculin-white-striped',
  clodsire: 'wooper-paldea',
  'ursaluna-bloodmoon': null,
};
