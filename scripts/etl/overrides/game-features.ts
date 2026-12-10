/**
 * Hand-curated per-game metadata that PokeAPI does not model: display names, signature colours
 * and which battle mechanics a game supports.
 *
 * Sources (accessed 2026-12-10):
 * - Bulbapedia, "Ability" — abilities debut in Generation III; absent in Let's Go and
 *   Legends: Arceus. https://bulbapedia.bulbagarden.net/wiki/Ability
 * - Bulbapedia, "Hidden Ability" — Generation V onward.
 * - Bulbapedia, "Nature" — Generation III onward (also Let's Go / Legends: Arceus).
 * - Bulbapedia, "Held item" — Generation II onward; Let's Go and Legends: Arceus have none.
 * - Bulbapedia, "Damage category" — per-move physical/special split from Generation IV.
 * - Bulbapedia, "Individual values", "Effort values", "Awakening values", "Effort level".
 * - Bulbapedia, "Mega Evolution" (X/Y, ORAS, Sun/Moon, USUM, Let's Go, Legends: Z-A),
 *   "Z-Move" (Sun/Moon, USUM), "Dynamax" (Sword/Shield), "Terastal phenomenon" (Scarlet/Violet).
 * Values that could not be confirmed against a primary source are marked `// VERIFY`.
 */
import type { GameFeatures } from '../../../src/data/schema.ts';

export interface GameMeta {
  readonly name: string;
  readonly shortName: string;
  /** Signature colour, lowercase `#rrggbb`. */
  readonly accent: string;
  readonly features: GameFeatures;
  /** Upstream data is known to be incomplete for this game. */
  readonly limitedData: boolean;
}

const GEN1: GameFeatures = {
  abilities: false,
  hiddenAbilities: false,
  natures: false,
  heldItems: false,
  statSystem: 'gen12',
  tera: false,
  mega: false,
  zMoves: false,
  dynamax: false,
  physSpecSplit: false,
};
const GEN2: GameFeatures = { ...GEN1, heldItems: true };
const GEN3: GameFeatures = { ...GEN2, abilities: true, natures: true, statSystem: 'modern' };
const GEN4: GameFeatures = { ...GEN3, physSpecSplit: true };
const GEN5: GameFeatures = { ...GEN4, hiddenAbilities: true };
const GEN6: GameFeatures = { ...GEN5, mega: true };
const GEN7: GameFeatures = { ...GEN6, zMoves: true };

/** Spin-offs without abilities or held items and with simplified training (AVs / effort levels). */
const SIMPLIFIED: GameFeatures = {
  ...GEN4,
  abilities: false,
  heldItems: false,
  statSystem: 'simplified',
};

const game = (
  name: string,
  shortName: string,
  accent: string,
  features: GameFeatures,
  limitedData = false,
): GameMeta => ({ name, shortName, accent, features, limitedData });

/** Keyed by the PokeAPI version-group identifier of each selectable (base) game. */
export const GAME_META: Readonly<Record<string, GameMeta>> = {
  'red-blue': game('Red & Blue', 'RB', '#e3350d', GEN1),
  yellow: game('Yellow', 'Y', '#f6c915', GEN1),
  'gold-silver': game('Gold & Silver', 'GS', '#c9a227', GEN2),
  crystal: game('Crystal', 'C', '#4fc3e8', GEN2),
  'ruby-sapphire': game('Ruby & Sapphire', 'RS', '#c1272d', GEN3),
  emerald: game('Emerald', 'E', '#2e8b57', GEN3),
  colosseum: game('Colosseum', 'Colo', '#7b5ea7', GEN3),
  xd: game('XD: Gale of Darkness', 'XD', '#4b3c8c', GEN3),
  'firered-leafgreen': game('FireRed & LeafGreen', 'FRLG', '#f26722', GEN3),
  'diamond-pearl': game('Diamond & Pearl', 'DP', '#5b7fd6', GEN4),
  platinum: game('Platinum', 'Pt', '#8a8f98', GEN4),
  'heartgold-soulsilver': game('HeartGold & SoulSilver', 'HGSS', '#d4a017', GEN4),
  'black-white': game('Black & White', 'BW', '#3a3a3a', GEN5),
  'black-2-white-2': game('Black 2 & White 2', 'B2W2', '#2f4b6e', GEN5),
  'x-y': game('X & Y', 'XY', '#1e6fc8', GEN6),
  'omega-ruby-alpha-sapphire': game('Omega Ruby & Alpha Sapphire', 'ORAS', '#c8382f', GEN6),
  'sun-moon': game('Sun & Moon', 'SM', '#f39c35', GEN7),
  'ultra-sun-ultra-moon': game('Ultra Sun & Ultra Moon', 'USUM', '#e4572e', GEN7),
  // Let's Go keeps natures and Mega Evolution but has no abilities or held items; AVs replace EVs.
  'lets-go-pikachu-lets-go-eevee': game(
    "Let's Go, Pikachu! & Let's Go, Eevee!",
    'LGPE',
    '#f2c230',
    { ...SIMPLIFIED, mega: true },
  ),
  'sword-shield': game('Sword & Shield', 'SwSh', '#1da1e2', { ...GEN5, dynamax: true }),
  'brilliant-diamond-shining-pearl': game(
    'Brilliant Diamond & Shining Pearl',
    'BDSP',
    '#7b9ae0',
    GEN5,
  ),
  // Effort levels replace EVs; no abilities, no held items.
  'legends-arceus': game('Legends: Arceus', 'PLA', '#3f6f8f', SIMPLIFIED),
  'scarlet-violet': game('Scarlet & Violet', 'SV', '#e0452b', { ...GEN5, tera: true }),
  'legends-za': game('Legends: Z-A', 'Z-A', '#2bb3a3', {
    ...GEN5,
    abilities: true, // VERIFY
    hiddenAbilities: false, // VERIFY
    heldItems: true, // Mega Stones are held.
    statSystem: 'simplified', // VERIFY
    mega: true,
  }),
  // Upstream learnsets cover only ~208 of the 254 Champions dex species ("train" method only).
  champions: game(
    'Pokémon Champions',
    'Champions',
    '#ffb100',
    {
      ...GEN5,
      mega: true, // VERIFY
      tera: false, // VERIFY
    },
    true,
  ),
};

/** National mode exposes every mechanic so that any option can be explored. */
export const NATIONAL_META: GameMeta = game('National Dex', 'National', '#6b7280', {
  ...GEN7,
  dynamax: true,
  tera: true,
});

/** DLC version groups fold into their base game; their dexes become toggles. */
export const DLC_VERSION_GROUPS: Readonly<Record<string, { parent: string; name: string }>> = {
  'the-isle-of-armor': { parent: 'sword-shield', name: 'The Isle of Armor' },
  'the-crown-tundra': { parent: 'sword-shield', name: 'The Crown Tundra' },
  'the-teal-mask': { parent: 'scarlet-violet', name: 'The Teal Mask' },
  'the-indigo-disk': { parent: 'scarlet-violet', name: 'The Indigo Disk' },
  'mega-dimension': { parent: 'legends-za', name: 'Mega Dimension' },
};

/** Japanese-only originals duplicate Red & Blue data and are not offered. */
export const HIDDEN_VERSION_GROUPS: readonly string[] = ['red-green-japan', 'blue-japan'];
