import { describe, expect, it } from 'vitest';

import { itemSpriteUrl, SPRITE_BASE_URL } from './sprites';

describe('itemSpriteUrl', () => {
  it('uses the bag icon for Z-Crystals and the plain icon otherwise', () => {
    expect(itemSpriteUrl('firium-z')).toBe(`${SPRITE_BASE_URL}items/firium-z--bag.png`);
    expect(itemSpriteUrl('leftovers')).toBe(`${SPRITE_BASE_URL}items/leftovers.png`);
    expect(itemSpriteUrl('garchompite-z')).toBe(`${SPRITE_BASE_URL}items/garchompite-z.png`);
  });
});
