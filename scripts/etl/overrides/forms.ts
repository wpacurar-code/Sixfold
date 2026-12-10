/**
 * Hand-curated form data PokeAPI does not encode.
 */

/**
 * Pokémon that exist in the data but can never be on a player's team and are not battle
 * transformations a team member can reach. They are dropped from every output.
 *
 * - Totem Pokémon are boss-only variants in Sun/Moon and USUM (Bulbapedia, "Totem Pokémon").
 * - Koraidon's builds and Miraidon's modes are traversal-only forms (Bulbapedia, "Koraidon").
 * - Eternamax Eternatus only appears in a scripted battle (Bulbapedia, "Eternatus").
 */
export function isUnobtainable(slug: string): boolean {
  return slug.includes('-totem') || UNOBTAINABLE_SLUGS.has(slug);
}

const UNOBTAINABLE_SLUGS: ReadonlySet<string> = new Set([
  'koraidon-limited-build',
  'koraidon-sprinting-build',
  'koraidon-swimming-build',
  'koraidon-gliding-build',
  'miraidon-low-power-mode',
  'miraidon-drive-mode',
  'miraidon-aquatic-mode',
  'miraidon-glide-mode',
  'eternatus-eternamax',
]);

/**
 * Base Pokémon of battle-only forms whose base cannot be derived from the identifier
 * (see `transform/forms.ts#findBattleFormBase`). Keyed by battle-form slug.
 *
 * - Ash-Greninja requires the Battle Bond ability variant (Bulbapedia, "Ash-Greninja").
 * - Complete Forme needs Power Construct; the 50% Power Construct variant is used as the base.
 * - Ultra Necrozma bursts from Dusk Mane or Dawn Wings; the schema allows one base, Dusk Mane.
 */
export const BATTLE_FORM_BASE: Readonly<Record<string, string>> = {
  'greninja-ash': 'greninja-battle-bond',
  'zygarde-complete': 'zygarde-50-power-construct',
  'necrozma-ultra': 'necrozma-dusk',
};

/**
 * Items that trigger battle-only forms but cannot be derived by the Mega Stone heuristic.
 * Keyed by battle-form slug → item slug, or `null` when no item is needed.
 *
 * - Mega Rayquaza needs Dragon Ascent instead of a stone (Bulbapedia, "Mega Evolution").
 * - Primal Reversion is triggered by the Blue/Red Orb (Bulbapedia, "Primal Reversion").
 * - Crowned Zacian/Zamazenta hold the Rusted Sword/Shield (Bulbapedia, "Rusted Sword").
 */
export const BATTLE_FORM_ITEMS: Readonly<Record<string, string | null>> = {
  'rayquaza-mega': null,
  'kyogre-primal': 'blue-orb',
  'groudon-primal': 'red-orb',
  'zacian-crowned': 'rusted-sword',
  'zamazenta-crowned': 'rusted-shield',
};
