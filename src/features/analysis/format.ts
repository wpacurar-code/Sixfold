/**
 * Formatting for type-effectiveness multipliers. Colour is never the only signal: every
 * heatmap cell prints `formatMultiplier`, and screen readers get `describeMultiplier`.
 */

/** Diverging buckets, from fully resisted to doubly weak. */
export type MultiplierTone = 'immune' | 'quarter' | 'half' | 'neutral' | 'weak' | 'double';

const FRACTIONS: ReadonlyMap<number, string> = new Map([
  [0.125, '⅛'],
  [0.25, '¼'],
  [0.5, '½'],
]);

/** `1.25` → `1.25`, `2` → `2`: at most two decimals, no trailing zeros. */
const decimal = (x: number) => String(Math.round(x * 100) / 100);

/**
 * Compact cell text: `4×`, `2×`, `½`, `¼`, `0`, and an empty string for neutral (×1), so the
 * table reads as signal on a quiet background. Ability modifiers can produce other values
 * (`1.25×`, `2.5×`, `⅛`).
 */
export function formatMultiplier(x: number): string {
  if (x === 1) return '';
  if (x === 0) return '0';
  return FRACTIONS.get(x) ?? `${decimal(x)}×`;
}

/** Bucket for colouring: ≤¼ double resist, <1 resist, >1 weak, ≥4 doubly weak. */
export function multiplierTone(x: number): MultiplierTone {
  if (x === 0) return 'immune';
  if (x <= 0.25) return 'quarter';
  if (x < 1) return 'half';
  if (x === 1) return 'neutral';
  return x >= 4 ? 'double' : 'weak';
}

const TONE_WORDS: Readonly<Record<MultiplierTone, string>> = {
  immune: 'immune',
  quarter: 'double resist',
  half: 'resists',
  neutral: 'neutral',
  weak: 'weak',
  double: 'double weak',
};

/** Full text for assistive tech, e.g. `4× damage (double weak)`, `immune`. */
export function describeMultiplier(x: number): string {
  if (x === 0) return 'immune (no damage)';
  return `${decimal(x)}× damage (${TONE_WORDS[multiplierTone(x)]})`;
}

/** Background + foreground utilities per tone (literal strings so Tailwind generates them). */
export const TONE_CLASS: Readonly<Record<MultiplierTone, string>> = {
  immune: 'bg-eff-0 text-eff-0-fg',
  quarter: 'bg-eff-quarter text-eff-quarter-fg',
  half: 'bg-eff-half text-eff-half-fg',
  neutral: 'bg-eff-neutral text-eff-neutral-fg',
  weak: 'bg-eff-2 text-eff-2-fg',
  double: 'bg-eff-4 text-eff-4-fg',
};

/** Legend entries, resisted → weak. */
export const TONE_LEGEND: readonly { readonly tone: MultiplierTone; readonly label: string }[] = [
  { tone: 'immune', label: 'Immune' },
  { tone: 'quarter', label: '¼' },
  { tone: 'half', label: '½' },
  { tone: 'neutral', label: '1×' },
  { tone: 'weak', label: '2×' },
  { tone: 'double', label: '4×' },
];

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'] as const;

/** `9` → `IX` (generations 1–9). */
export function romanGeneration(gen: number): string {
  return ROMAN[gen] ?? String(gen);
}
