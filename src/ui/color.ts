/**
 * Minimal colour math for the design system: OKLCH → linear sRGB → WCAG relative luminance.
 *
 * Used by tests to prove token contrast, and by `type-colors.ts` to pick legible foregrounds.
 * Reference: Björn Ottosson, "A perceptual color space for image processing" (OKLab), and
 * WCAG 2.2 §1.4.3 (relative luminance and contrast ratio).
 */

/** A colour in OKLCH: lightness 0–1, chroma ≥ 0 (≈0–0.37 in sRGB), hue in degrees. */
export interface Oklch {
  readonly l: number;
  readonly c: number;
  readonly h: number;
}

/** Linear-light sRGB channels; values outside 0–1 mean the colour is out of the sRGB gamut. */
export type LinearRgb = readonly [r: number, g: number, b: number];

export function oklchToLinearSrgb({ l, c, h }: Oklch): LinearRgb {
  const rad = (h * Math.PI) / 180;
  const a = c * Math.cos(rad);
  const b = c * Math.sin(rad);

  const l1 = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m1 = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s1 = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;

  return [
    4.0767416621 * l1 - 3.3077115913 * m1 + 0.2309699292 * s1,
    -1.2684380046 * l1 + 2.6097574011 * m1 - 0.3413193965 * s1,
    -0.0041960863 * l1 - 0.7034186147 * m1 + 1.707614701 * s1,
  ];
}

/**
 * Whether a colour is displayable in sRGB. A small tolerance absorbs rounding so that colours
 * sitting exactly on the gamut boundary are accepted.
 */
export function isInSrgbGamut(color: Oklch, tolerance = 0.001): boolean {
  return oklchToLinearSrgb(color).every((v) => v >= -tolerance && v <= 1 + tolerance);
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** WCAG relative luminance (0 = black, 1 = white). Out-of-gamut channels are clipped. */
export function relativeLuminance(color: Oklch): number {
  const [r, g, b] = oklchToLinearSrgb(color);
  return 0.2126 * clamp01(r) + 0.7152 * clamp01(g) + 0.0722 * clamp01(b);
}

/** WCAG contrast ratio between two colours, from 1 (identical) to 21 (black on white). */
export function contrastRatio(a: Oklch, b: Oklch): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const trim = (n: number, digits: number) => String(Number(n.toFixed(digits)));

/** Serialise to CSS, e.g. `oklch(0.66 0.16 38)`. `hue` may be a `var(...)` reference. */
export function formatOklch({ l, c, h }: Oklch, hue: string = trim(h, 1)): string {
  return `oklch(${trim(l, 3)} ${trim(c, 3)} ${hue})`;
}
