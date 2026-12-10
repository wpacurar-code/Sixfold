/**
 * Version groups whose learnsets National mode uses only when a Pokémon has no learnset in any
 * other game. Their move pools are deliberately reduced compared with the core series:
 *
 * - Let's Go and Legends: Arceus / Legends: Z-A use small, game-specific move lists
 *   (Bulbapedia, "Pokémon: Let's Go, Pikachu! and Let's Go, Eevee!", "Pokémon Legends: Arceus",
 *   "Pokémon Legends: Z-A").
 * - Champions data upstream lists only the "train" method for ~208 species.
 */
export const NATIONAL_LEARNSET_FALLBACK_ONLY: readonly string[] = [
  'champions',
  'legends-za',
  'legends-arceus',
  'lets-go-pikachu-lets-go-eevee',
];
