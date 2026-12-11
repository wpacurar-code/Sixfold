import { describe, expect, it } from 'vitest';

import { TYPE_SLUGS } from '@/data/schema';

import { contrastRatio, isInSrgbGamut, relativeLuminance, type Oklch } from './color';
import { renderTypesCss, typeColor, typeSolidForeground, type Theme } from './type-colors';

// The dom test project disables CSS processing (`css: false`), so a `?raw` import would yield ''.
// Read the stylesheet from disk instead (Vitest runs from the repo root). The module specifier is
// a variable so that `tsc` does not need Node's type definitions for the app project.
interface NodeFs {
  readFileSync: (path: string, encoding: 'utf8') => string;
}
const nodeFsModule = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ nodeFsModule)) as NodeFs;
const tokensCss = readFileSync('src/styles/tokens.css', 'utf8');

const THEMES: readonly Theme[] = ['light', 'dark'];
const WHITE: Oklch = { l: 1, c: 0, h: 0 };
const BLACK: Oklch = { l: 0, c: 0, h: 0 };

describe('color math', () => {
  it('maps the extremes to WCAG luminance 0 and 1', () => {
    expect(relativeLuminance(BLACK)).toBeCloseTo(0, 6);
    expect(relativeLuminance(WHITE)).toBeCloseTo(1, 4);
    expect(contrastRatio(WHITE, BLACK)).toBeCloseTo(21, 2);
  });

  it('matches a known sRGB reference (#808080 ≈ oklch(0.5999 0 0), luminance 0.2159)', () => {
    expect(relativeLuminance({ l: 0.59987, c: 0, h: 0 })).toBeCloseTo(0.2159, 3);
  });

  it('detects out-of-gamut colours', () => {
    expect(isInSrgbGamut({ l: 0.66, c: 0.16, h: 48 })).toBe(true);
    expect(isInSrgbGamut({ l: 0.38, c: 0.3, h: 95 })).toBe(false);
  });
});

describe('type colours', () => {
  it('keeps src/styles/types.css in sync with type-colors.ts', async () => {
    await expect(renderTypesCss()).toMatchFileSnapshot('../styles/types.css');
  });

  describe.each(THEMES)('%s theme', (theme) => {
    it.each(TYPE_SLUGS)('%s chip ink on chip background meets AA (4.5:1)', (slug) => {
      const ratio = contrastRatio(typeColor(slug, 'ink', theme), typeColor(slug, 'soft', theme));
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it.each(TYPE_SLUGS)('%s colours are inside the sRGB gamut', (slug) => {
      for (const role of ['solid', 'fg', 'soft', 'ink'] as const) {
        expect(isInSrgbGamut(typeColor(slug, role, theme))).toBe(true);
      }
    });
  });

  it.each(TYPE_SLUGS)('%s solid fill has ≥3:1 contrast with its chosen foreground', (slug) => {
    const ratio = contrastRatio(typeColor(slug, 'fg', 'light'), typeColor(slug, 'solid', 'light'));
    expect(ratio).toBeGreaterThanOrEqual(3);
  });

  it('picks a dark foreground for light solids and a light one for the deep dark-type fill', () => {
    expect(typeSolidForeground('electric')).toBe('dark');
    expect(typeSolidForeground('dark')).toBe('light');
  });
});

/** Extract `--name: oklch(l c h)` declarations from one rule block of tokens.css. */
function tokenBlock(selector: string): Map<string, Oklch> {
  const start = tokensCss.indexOf(`${selector} {`);
  const block = tokensCss.slice(start, tokensCss.indexOf('}', start));
  const tokens = new Map<string, Oklch>();
  for (const [, name, l, c, h] of block.matchAll(
    /--([\w-]+):\s*oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)/g,
  )) {
    if (name && l && c && h) tokens.set(name, { l: Number(l), c: Number(c), h: Number(h) });
  }
  return tokens;
}

describe('neutral and semantic tokens', () => {
  const blocks: Record<Theme, Map<string, Oklch>> = {
    light: tokenBlock(':root'),
    dark: new Map([...tokenBlock(':root'), ...tokenBlock("[data-theme='dark']")]),
  };

  /** [foreground, background, minimum ratio] pairs that must hold in both themes. */
  const pairs: readonly (readonly [string, string, number])[] = [
    ['text', 'bg', 7],
    ['text-muted', 'bg', 4.5],
    ['text-muted', 'surface-3', 4.5],
    ['text-faint', 'bg', 4.5],
    ['text-faint', 'surface-1', 4.5],
    ['text-faint', 'surface-2', 4.5],
    ['text-faint', 'surface-3', 4.5],
    ['text-faint', 'surface-overlay', 4.5],
    ['accent-fg', 'accent', 4.5],
    ['accent-text', 'bg', 4.5],
    ['accent-text', 'surface-1', 4.5],
    ['success', 'surface-1', 4.5],
    ['warning', 'surface-1', 4.5],
    ['danger', 'surface-1', 4.5],
    ['danger-fg', 'danger-solid', 4.5],
    ['eff-0-fg', 'eff-0', 4.5],
    ['eff-quarter-fg', 'eff-quarter', 4.5],
    ['eff-half-fg', 'eff-half', 4.5],
    ['eff-2-fg', 'eff-2', 4.5],
    ['eff-4-fg', 'eff-4', 4.5],
  ];

  describe.each(THEMES)('%s theme', (theme) => {
    it.each(pairs)('%s on %s ≥ %d:1', (fg, bg, min) => {
      const a = blocks[theme].get(fg);
      const b = blocks[theme].get(bg);
      expect(a, `--${fg}`).toBeDefined();
      expect(b, `--${bg}`).toBeDefined();
      if (a && b) expect(contrastRatio(a, b)).toBeGreaterThanOrEqual(min);
    });

    it('keeps text-faint a step quieter than text-muted', () => {
      const bg = blocks[theme].get('bg');
      const muted = blocks[theme].get('text-muted');
      const faint = blocks[theme].get('text-faint');
      if (!bg || !muted || !faint) throw new Error('missing neutral tokens');
      expect(contrastRatio(faint, bg)).toBeLessThan(contrastRatio(muted, bg));
    });
  });
});
