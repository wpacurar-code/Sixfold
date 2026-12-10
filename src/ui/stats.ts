import type { StatKey } from '@/data/schema';

/** Compact labels for dense layouts (stat bars, hexagon). */
export const STAT_SHORT_LABELS: Readonly<Record<StatKey, string>> = {
  hp: 'HP',
  atk: 'Atk',
  def: 'Def',
  spa: 'SpA',
  spd: 'SpD',
  spe: 'Spe',
};

/** Full labels for accessible names and tooltips. */
export const STAT_LABELS: Readonly<Record<StatKey, string>> = {
  hp: 'HP',
  atk: 'Attack',
  def: 'Defense',
  spa: 'Special Attack',
  spd: 'Special Defense',
  spe: 'Speed',
};

/** Background utility per stat (literal strings so Tailwind generates them). */
export const STAT_BG_CLASS: Readonly<Record<StatKey, string>> = {
  hp: 'bg-stat-hp',
  atk: 'bg-stat-atk',
  def: 'bg-stat-def',
  spa: 'bg-stat-spa',
  spd: 'bg-stat-spd',
  spe: 'bg-stat-spe',
};

/** Nature effect on a stat: raised (×1.1) or lowered (×0.9). */
export type NatureEffect = 'up' | 'down';

export function natureEffectText(effect: NatureEffect): string {
  return effect === 'up' ? 'raised by nature' : 'lowered by nature';
}
