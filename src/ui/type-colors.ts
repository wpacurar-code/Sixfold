/**
 * Single source of truth for the 18 type colours.
 *
 * Every type has one hue angle. Each colour *role* (solid fill, soft chip background, chip ink)
 * is rendered at a fixed OKLCH lightness and chroma per theme, so all types sit at the same
 * perceptual weight and the palette reads as one family. Exceptions are explicit and few:
 * - greyish types (normal, dark, steel) get reduced chroma;
 * - yellows and cyans (electric, ice, ground, bug) get a lighter solid, because a mid-lightness
 *   yellow turns olive;
 * - dark gets a deep solid so it is not confused with normal.
 * Chroma is finally clamped to the sRGB gamut so that browsers never have to gamut-map (which
 * would shift hue and break the contrast maths).
 *
 * `src/styles/types.css` is generated from this module: `color.test.ts` compares the file with
 * `renderTypesCss()` (a Vitest file snapshot). After changing anything here, regenerate it with
 * `npx vitest run --project dom src/ui/color.test.ts -u`.
 */
import { TYPE_SLUGS, type TypeSlug } from '@/data/schema';

import { contrastRatio, formatOklch, isInSrgbGamut, type Oklch } from './color';

export type Theme = 'light' | 'dark';

/** Colour roles. `fg` is the text colour used on top of `solid`. */
export type TypeRole = 'solid' | 'fg' | 'soft' | 'ink';

interface LightnessChroma {
  readonly l: number;
  readonly c: number;
}

/** Hue angle (OKLCH degrees) per type, tuned from the canonical in-game palette. */
export const TYPE_HUES: Readonly<Record<TypeSlug, number>> = {
  normal: 100,
  fire: 48,
  water: 255,
  electric: 95,
  grass: 142,
  ice: 205,
  fighting: 25,
  poison: 328,
  ground: 75,
  flying: 270,
  psychic: 2,
  bug: 120,
  rock: 90,
  ghost: 308,
  dragon: 285,
  dark: 50,
  steel: 240,
  fairy: 345,
};

type SurfaceRole = Exclude<TypeRole, 'fg'>;

/** Lightness and target chroma per role and theme (before per-type scaling and gamut clamp). */
export const TYPE_ROLE_DEFAULTS: Readonly<
  Record<Theme, Readonly<Record<SurfaceRole, LightnessChroma>>>
> = {
  light: {
    solid: { l: 0.66, c: 0.16 },
    soft: { l: 0.93, c: 0.05 },
    ink: { l: 0.38, c: 0.13 },
  },
  dark: {
    solid: { l: 0.66, c: 0.16 },
    soft: { l: 0.3, c: 0.07 },
    ink: { l: 0.88, c: 0.09 },
  },
};

interface TypeTuning {
  /** Multiplier applied to every role's target chroma. */
  readonly chroma?: number;
  /** Lightness override for the solid fill (shared by both themes). */
  readonly solidL?: number;
}

export const TYPE_TUNING: Readonly<Partial<Record<TypeSlug, TypeTuning>>> = {
  normal: { chroma: 0.4 },
  dark: { chroma: 0.3, solidL: 0.48 },
  steel: { chroma: 0.25, solidL: 0.72 },
  electric: { solidL: 0.84 },
  ice: { chroma: 0.8, solidL: 0.8 },
  ground: { solidL: 0.76 },
  bug: { solidL: 0.72 },
  grass: { solidL: 0.7 },
  rock: { chroma: 0.8, solidL: 0.68 },
};

/** Foreground candidates for solid fills, tinted towards the type hue. */
const SOLID_FOREGROUND: Readonly<Record<'light' | 'dark', LightnessChroma>> = {
  light: { l: 0.99, c: 0.005 },
  dark: { l: 0.22, c: 0.03 },
};

/** Largest in-gamut chroma at a given lightness and hue (binary search, 1e-4 precision). */
function maxChroma(l: number, h: number): number {
  let lo = 0;
  let hi = 0.4;
  while (hi - lo > 1e-4) {
    const mid = (lo + hi) / 2;
    if (isInSrgbGamut({ l, c: mid, h }, 0)) lo = mid;
    else hi = mid;
  }
  return lo;
}

const round3 = (n: number) => Math.floor(n * 1000) / 1000;

function resolve(slug: TypeSlug, { l, c }: LightnessChroma): Oklch {
  const h = TYPE_HUES[slug];
  const target = c * (TYPE_TUNING[slug]?.chroma ?? 1);
  // Floor (not round) so the clamped value never crosses the gamut boundary.
  return { l, c: round3(Math.min(target, maxChroma(l, h))), h };
}

/** Which text tone sits on the type's solid fill (whichever contrasts more). */
export function typeSolidForeground(slug: TypeSlug): 'light' | 'dark' {
  const solid = typeColor(slug, 'solid', 'light');
  const light = resolve(slug, SOLID_FOREGROUND.light);
  const dark = resolve(slug, SOLID_FOREGROUND.dark);
  return contrastRatio(solid, light) >= contrastRatio(solid, dark) ? 'light' : 'dark';
}

/** The resolved OKLCH colour for a type, role and theme. */
export function typeColor(slug: TypeSlug, role: TypeRole, theme: Theme): Oklch {
  switch (role) {
    case 'solid': {
      const base = TYPE_ROLE_DEFAULTS[theme].solid;
      return resolve(slug, { l: TYPE_TUNING[slug]?.solidL ?? base.l, c: base.c });
    }
    case 'fg':
      return resolve(slug, SOLID_FOREGROUND[typeSolidForeground(slug)]);
    case 'soft':
    case 'ink':
      return resolve(slug, TYPE_ROLE_DEFAULTS[theme][role]);
  }
}

/** Display label, e.g. `fire` → `Fire`. */
export function typeLabel(slug: TypeSlug): string {
  return slug.charAt(0).toUpperCase() + slug.slice(1);
}

const hueVar = (slug: TypeSlug) => `var(--type-${slug}-h)`;

function declarations(theme: Theme, roles: readonly TypeRole[]): string[] {
  return TYPE_SLUGS.flatMap((slug) => [
    ...(theme === 'light' ? [`  --type-${slug}-h: ${TYPE_HUES[slug]};`] : []),
    ...roles.map((role) => {
      const suffix = role === 'solid' ? '' : `-${role}`;
      return `  --type-${slug}${suffix}: ${formatOklch(typeColor(slug, role, theme), hueVar(slug))};`;
    }),
  ]);
}

/** The full content of `src/styles/types.css`. */
export function renderTypesCss(): string {
  const contextual = (slug: TypeSlug) =>
    [
      `[data-type='${slug}'] {`,
      `  --type: var(--type-${slug});`,
      `  --type-fg: var(--type-${slug}-fg);`,
      `  --type-soft: var(--type-${slug}-soft);`,
      `  --type-ink: var(--type-${slug}-ink);`,
      `}`,
    ].join('\n');

  const themeUtilities = TYPE_SLUGS.flatMap((slug) =>
    ['', '-fg', '-soft', '-ink'].map(
      (suffix) => `  --color-type-${slug}${suffix}: var(--type-${slug}${suffix});`,
    ),
  );

  return [
    '/*',
    ' * GENERATED from src/ui/type-colors.ts. Do not edit by hand.',
    ' * Regenerate: npx vitest run --project dom src/ui/color.test.ts -u',
    ' */',
    '',
    ':root {',
    ...declarations('light', ['solid', 'fg', 'soft', 'ink']),
    '}',
    '',
    "[data-theme='dark'] {",
    ...declarations('dark', ['soft', 'ink']),
    '}',
    '',
    '/* Type context: `data-type="fire"` exposes --type, --type-fg, --type-soft, --type-ink. */',
    ...TYPE_SLUGS.map(contextual).join('\n\n').split('\n'),
    '',
    '@theme inline {',
    '  --color-type: var(--type);',
    '  --color-type-fg: var(--type-fg);',
    '  --color-type-soft: var(--type-soft);',
    '  --color-type-ink: var(--type-ink);',
    ...themeUtilities,
    '}',
    '',
  ].join('\n');
}
