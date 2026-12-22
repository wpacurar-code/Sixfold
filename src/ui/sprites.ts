/** PokeAPI sprite URLs (served from GitHub's raw CDN, CORS-enabled for canvas export). */
export const SPRITE_BASE_URL = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/';

const shinySegment = (shiny: boolean) => (shiny ? '/shiny' : '');

/** Official artwork, 475×475 PNG. */
export function artworkUrl(id: number, shiny = false): string {
  return `${SPRITE_BASE_URL}pokemon/other/official-artwork${shinySegment(shiny)}/${id}.png`;
}

/** Pokémon HOME render, 512×512 PNG. */
export function homeUrl(id: number, shiny = false): string {
  return `${SPRITE_BASE_URL}pokemon/other/home${shinySegment(shiny)}/${id}.png`;
}

/** Classic front sprite, 96×96 pixel art. */
export function frontUrl(id: number, shiny = false): string {
  return `${SPRITE_BASE_URL}pokemon${shinySegment(shiny)}/${id}.png`;
}

/** Animated Showdown sprite (GIF). */
export function showdownGifUrl(id: number, shiny = false): string {
  return `${SPRITE_BASE_URL}pokemon/other/showdown${shinySegment(shiny)}/${id}.gif`;
}

/**
 * Bag item icon, 30×30 PNG, e.g. `itemSpriteUrl('leftovers')`. Z-Crystals (`firium-z`…) only
 * exist with a `--bag` suffix.
 */
export function itemSpriteUrl(slug: string): string {
  return `${SPRITE_BASE_URL}items/${slug}${slug.endsWith('ium-z') ? '--bag' : ''}.png`;
}

/** Fallback order used by `<Sprite>`: best quality first. */
export function spriteChain(id: number, shiny = false): readonly string[] {
  return [artworkUrl(id, shiny), homeUrl(id, shiny), frontUrl(id, shiny)];
}
