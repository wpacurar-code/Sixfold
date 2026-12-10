import type { StatKey } from '@/data/schema';
import type { NatureSlug } from '@/domain/team/model';

export type BattleStat = Exclude<StatKey, 'hp'>;

export interface Nature {
  readonly slug: NatureSlug;
  readonly name: string;
  /** `null` for neutral natures. */
  readonly plus: BattleStat | null;
  readonly minus: BattleStat | null;
}

/** Row/column order of the nature grid. */
export const NATURE_GRID_STATS: readonly BattleStat[] = ['atk', 'def', 'spa', 'spd', 'spe'];

/** Nature names laid out as the grid: row = boosted stat, column = lowered stat. */
const GRID: readonly (readonly [NatureSlug, string][])[] = [
  [
    ['hardy', 'Hardy'],
    ['lonely', 'Lonely'],
    ['adamant', 'Adamant'],
    ['naughty', 'Naughty'],
    ['brave', 'Brave'],
  ],
  [
    ['bold', 'Bold'],
    ['docile', 'Docile'],
    ['impish', 'Impish'],
    ['lax', 'Lax'],
    ['relaxed', 'Relaxed'],
  ],
  [
    ['modest', 'Modest'],
    ['mild', 'Mild'],
    ['bashful', 'Bashful'],
    ['rash', 'Rash'],
    ['quiet', 'Quiet'],
  ],
  [
    ['calm', 'Calm'],
    ['gentle', 'Gentle'],
    ['careful', 'Careful'],
    ['quirky', 'Quirky'],
    ['sassy', 'Sassy'],
  ],
  [
    ['timid', 'Timid'],
    ['hasty', 'Hasty'],
    ['jolly', 'Jolly'],
    ['naive', 'Naive'],
    ['serious', 'Serious'],
  ],
];

/** All 25 natures, ordered as a 5×5 grid: row = boosted stat, column = lowered stat. */
export const NATURES: readonly Nature[] = GRID.flatMap((row, r) =>
  row.map(([slug, name], c): Nature => {
    const neutral = r === c;
    return {
      slug,
      name,
      plus: neutral ? null : (NATURE_GRID_STATS[r] ?? null),
      minus: neutral ? null : (NATURE_GRID_STATS[c] ?? null),
    };
  }),
);

const BY_SLUG: ReadonlyMap<NatureSlug, Nature> = new Map(NATURES.map((n) => [n.slug, n]));

/** The nature with this slug (throws on an unknown slug: a programmer error). */
export function getNature(slug: NatureSlug): Nature {
  const nature = BY_SLUG.get(slug);
  if (!nature) throw new Error(`Unknown nature "${slug}"`);
  return nature;
}

/** Nature multiplier for a stat, as a percentage (110 / 100 / 90) to keep the math integral. */
export function natureModifier(nature: NatureSlug | null, stat: StatKey): 90 | 100 | 110 {
  if (nature === null || stat === 'hp') return 100;
  const { plus, minus } = getNature(nature);
  if (plus === stat) return 110;
  if (minus === stat) return 90;
  return 100;
}
