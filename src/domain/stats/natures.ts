import type { StatKey } from '@/data/schema';
import type { NatureSlug } from '@/domain/team/model';
import { notImplemented } from '@/lib/invariant';

export interface Nature {
  readonly slug: NatureSlug;
  readonly name: string;
  /** `null` for neutral natures. */
  readonly plus: Exclude<StatKey, 'hp'> | null;
  readonly minus: Exclude<StatKey, 'hp'> | null;
}

/** All 25 natures, ordered as a 5×5 grid: row = boosted stat, column = lowered stat. */
export const NATURES: readonly Nature[] = [];

export function getNature(_slug: NatureSlug): Nature {
  return notImplemented('getNature');
}
