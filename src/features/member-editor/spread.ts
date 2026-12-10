/**
 * Pure EV/IV editing rules for the stat editor: per-system limits, clamping (including the
 * modern 510 budget) and quick presets. All functions return new tuples.
 */
import type { StatTuple } from '@/data/schema';
import {
  defaultEvs,
  defaultIvs,
  gen12Dvs,
  MAX_DV,
  MAX_EV_PER_STAT,
  MAX_EV_TOTAL,
  MAX_IV,
  type StatSystem,
} from '@/domain';

/** Slider granularity: every 4 EVs is one stat point at level 100. */
export const EV_STEP = 4;

export interface SpreadLimits {
  /** Highest IV (or DV in Gen 1/2). */
  readonly ivMax: number;
  readonly evMax: number;
  /** Total EV budget; `null` when there is none (Gen 1/2 stat experience). */
  readonly evTotal: number | null;
}

export function spreadLimits(system: StatSystem): SpreadLimits {
  return system === 'gen12'
    ? { ivMax: MAX_DV, evMax: MAX_EV_PER_STAT, evTotal: null }
    : { ivMax: MAX_IV, evMax: MAX_EV_PER_STAT, evTotal: MAX_EV_TOTAL };
}

export const sumStats = (stats: StatTuple): number => stats.reduce((sum, v) => sum + v, 0);

const clampInt = (value: number, min: number, max: number): number =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, Math.trunc(value))) : min;

const withValue = (stats: StatTuple, index: number, value: number): StatTuple => {
  const next: StatTuple = [...stats];
  next[index] = value;
  return next;
};

export interface EvChange {
  readonly evs: StatTuple;
  /** The value actually stored for the stat. */
  readonly value: number;
  /** True when the per-stat or total budget lowered the requested value. */
  readonly capped: boolean;
  /** True when it was the total budget (not the per-stat limit) that capped the value. */
  readonly cappedByBudget: boolean;
}

/**
 * Set one stat's EVs: clamped to 0…252 and, where there is a total budget, to whatever the other
 * stats leave over (never below 0, so an over-budget import can still be reduced).
 */
export function setEv(
  evs: StatTuple,
  index: number,
  requested: number,
  system: StatSystem,
): EvChange {
  const limits = spreadLimits(system);
  const perStat = clampInt(requested, 0, limits.evMax);
  const others = sumStats(evs) - (evs[index] ?? 0);
  const budgetLeft = limits.evTotal === null ? Infinity : Math.max(0, limits.evTotal - others);
  const value = Math.min(perStat, budgetLeft);
  const wanted = Number.isFinite(requested) ? Math.trunc(requested) : 0;
  return {
    evs: withValue(evs, index, value),
    value,
    capped: value < wanted,
    cappedByBudget: perStat > budgetLeft,
  };
}

/**
 * Set one stat's IV (0–31) or, in Gen 1/2, DV (0–15). Gen 1/2 has one Special DV, stored in both
 * the SpA and SpD slots so the two never disagree; the HP DV is derived, so writes to it are
 * ignored.
 */
export function setIv(
  ivs: StatTuple,
  index: number,
  requested: number,
  system: StatSystem,
): StatTuple {
  const value = clampInt(requested, 0, spreadLimits(system).ivMax);
  if (system !== 'gen12') return withValue(ivs, index, value);
  if (index === 0) return ivs;
  if (index === 3 || index === 4) return withValue(withValue(ivs, 3, value), 4, value);
  return withValue(ivs, index, value);
}

/** Effective IVs as the stat formula reads them (Gen 1/2: derived HP DV, shared Special). */
export function effectiveIvs(ivs: StatTuple, system: StatSystem): StatTuple {
  return system === 'gen12' ? gen12Dvs(ivs) : ivs;
}

export type SpreadPresetId = 'max-atk-spe' | 'max-spa-spe' | 'bulky' | 'reset';

export interface SpreadPreset {
  readonly id: SpreadPresetId;
  readonly label: string;
  readonly description: string;
}

export const MODERN_PRESETS: readonly SpreadPreset[] = [
  { id: 'max-atk-spe', label: 'Max Atk/Spe', description: '252 Atk, 252 Spe, 4 HP' },
  { id: 'max-spa-spe', label: 'Max SpA/Spe', description: '252 SpA, 252 Spe, 4 HP' },
  { id: 'bulky', label: 'Bulky', description: '252 HP, 128 Def, 128 SpD' },
  { id: 'reset', label: 'Reset', description: 'No EVs, perfect IVs' },
];

export const GEN12_PRESETS: readonly SpreadPreset[] = [
  { id: 'reset', label: 'Reset', description: 'Maximum stat experience, perfect DVs' },
];

const PRESET_EVS: Readonly<Record<Exclude<SpreadPresetId, 'reset'>, StatTuple>> = {
  'max-atk-spe': [4, 252, 0, 0, 0, 252],
  'max-spa-spe': [4, 0, 0, 252, 0, 252],
  bulky: [252, 0, 128, 0, 128, 0],
};

/** The spread a preset produces. EV presets keep the current IVs; Reset restores both. */
export function applyPreset(
  id: SpreadPresetId,
  current: { readonly evs: StatTuple; readonly ivs: StatTuple },
  system: StatSystem,
): { evs: StatTuple; ivs: StatTuple } {
  if (id === 'reset') return { evs: defaultEvs(system), ivs: defaultIvs(system) };
  return { evs: [...PRESET_EVS[id]], ivs: current.ivs };
}

/** True when the spread already equals what the preset would produce. */
export function isPresetActive(
  id: SpreadPresetId,
  current: { readonly evs: StatTuple; readonly ivs: StatTuple },
  system: StatSystem,
): boolean {
  const next = applyPreset(id, current, system);
  return (
    next.evs.every((v, i) => v === current.evs[i]) && next.ivs.every((v, i) => v === current.ivs[i])
  );
}
