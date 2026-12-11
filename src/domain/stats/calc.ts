import {
  STAT_KEYS,
  type Game,
  type GameFeatures,
  type StatKey,
  type StatTuple,
  type TypeSlug,
} from '@/data/schema';
import { natureModifier } from '@/domain/stats/natures';
import { MAX_DV, MAX_EV_PER_STAT, MAX_IV, type TeamMember } from '@/domain/team/model';

export type StatInput = Pick<TeamMember, 'level' | 'evs' | 'ivs' | 'nature'>;
export type StatSystem = GameFeatures['statSystem'];

/** Short stat labels, as used by Showdown and the UI. */
export const STAT_LABELS: Readonly<Record<StatKey, string>> = {
  hp: 'HP',
  atk: 'Atk',
  def: 'Def',
  spa: 'SpA',
  spd: 'SpD',
  spe: 'Spe',
};

/** `STAT_LABELS` in stat-tuple order. */
export const STAT_LABEL_LIST: readonly string[] = STAT_KEYS.map((key) => STAT_LABELS[key]);

const filled = (value: number): StatTuple => [value, value, value, value, value, value];

/** Default IVs: 31, or DV 15 in Gen 1/2. */
export function defaultIvs(system: StatSystem): StatTuple {
  return filled(system === 'gen12' ? MAX_DV : MAX_IV);
}

/** Default EVs: 0, or maximum stat experience in Gen 1/2 (252, Showdown's convention). */
export function defaultEvs(system: StatSystem): StatTuple {
  return filled(system === 'gen12' ? MAX_EV_PER_STAT : 0);
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const mapStats = (fn: (index: number) => number): StatTuple => [
  fn(0),
  fn(1),
  fn(2),
  fn(3),
  fn(4),
  fn(5),
];

/** Shedinja (base HP 1) always has exactly 1 HP. */
const isFixedHp = (base: StatTuple) => base[0] === 1;

function modernStats(base: StatTuple, input: StatInput): StatTuple {
  const { level } = input;
  return mapStats((i) => {
    const iv = clamp(input.ivs[i] ?? MAX_IV, 0, MAX_IV);
    const ev = clamp(input.evs[i] ?? 0, 0, MAX_EV_PER_STAT);
    const core = Math.floor(((2 * (base[i] ?? 0) + iv + Math.floor(ev / 4)) * level) / 100);
    if (i === 0) return isFixedHp(base) ? 1 : core + level + 10;
    const stat = STAT_KEYS[i] ?? 'hp';
    return Math.floor(((core + 5) * natureModifier(input.nature, stat)) / 100);
  });
}

/**
 * Gen 1/2 determinant values. The Special DV is shared by Sp. Atk and Sp. Def (it is read from
 * `ivs[3]`), and the HP DV is derived from the low bits of the Attack, Defense, Speed and
 * Special DVs.
 */
export function gen12Dvs(ivs: StatTuple): StatTuple {
  const dv = (i: number) => clamp(ivs[i] ?? MAX_DV, 0, MAX_DV);
  const [atk, def, spc, spe] = [dv(1), dv(2), dv(3), dv(5)];
  const hp = ((atk & 1) << 3) | ((def & 1) << 2) | ((spe & 1) << 1) | (spc & 1);
  return [hp, atk, def, spc, spc, spe];
}

/**
 * Gen 1/2 formula. EVs are read as Showdown does for these generations: as
 * `ceil(sqrt(statExp))`, so 252 approximates maximum stat experience (65535). Sp. Def uses the
 * game's resolved Sp. Def base; Gen 1's single Special stat is not modelled separately.
 */
function gen12Stats(base: StatTuple, input: StatInput): StatTuple {
  const { level } = input;
  const dvs = gen12Dvs(input.ivs);
  return mapStats((i) => {
    const ev = clamp(input.evs[i] ?? 0, 0, MAX_EV_PER_STAT);
    const core = Math.floor(
      ((((base[i] ?? 0) + (dvs[i] ?? 0)) * 2 + Math.floor(ev / 4)) * level) / 100,
    );
    if (i === 0) return isFixedHp(base) ? 1 : core + level + 10;
    return core + 5;
  });
}

const SIMPLIFIED_SPREAD: Omit<StatInput, 'level'> = {
  ivs: [MAX_IV, MAX_IV, MAX_IV, MAX_IV, MAX_IV, MAX_IV],
  evs: [0, 0, 0, 0, 0, 0],
  nature: null,
};

/**
 * Final stats.
 * - `modern`: Gen 3+ formula with IVs/EVs/nature.
 * - `gen12`: DV (ivs interpreted as 0–15, HP DV derived) + stat-experience formula, with evs
 *   interpreted as 0–252 `ceil(sqrt(statExp))` equivalents (Showdown's convention). Nature is
 *   ignored.
 * - `simplified`: modern formula with IV 31, EV 0, neutral nature.
 */
export function calcStats(base: StatTuple, input: StatInput, system: StatSystem): StatTuple {
  switch (system) {
    case 'modern':
      return modernStats(base, input);
    case 'gen12':
      return gen12Stats(base, input);
    case 'simplified':
      return modernStats(base, { ...SIMPLIFIED_SPREAD, level: input.level });
  }
}

// ---------------------------------------------------------------------------------------------
// Hidden Power
// ---------------------------------------------------------------------------------------------

/** Slug of the move whose type depends on the user's IVs (Gen 2–7). */
export const HIDDEN_POWER_SLUG = 'hidden-power';

/** Hidden Power types in formula order; Normal and Fairy are impossible. */
export const HIDDEN_POWER_TYPES: readonly TypeSlug[] = [
  'fighting',
  'flying',
  'poison',
  'ground',
  'rock',
  'bug',
  'ghost',
  'steel',
  'fire',
  'water',
  'grass',
  'electric',
  'psychic',
  'ice',
  'dragon',
  'dark',
];

/**
 * Hidden Power exists from Gen 2 to Gen 7 in games with IVs (not Let's Go, Legends, Gen 8+).
 */
export function hasHiddenPower(game: Pick<Game, 'generation' | 'features'>): boolean {
  return game.generation >= 2 && game.generation <= 7 && game.features.statSystem !== 'simplified';
}

/**
 * Type of Hidden Power for these IVs, by the standard formulas.
 * - `gen12` (Gen 2): from the low two bits of the Attack and Defense DVs,
 *   `4 × (Atk mod 4) + (Def mod 4)`.
 * - otherwise (Gen 3+): from the lowest bit of each IV in HP, Atk, Def, Spe, SpA, SpD order,
 *   `floor(15 × bits / 63)`.
 */
export function hiddenPowerType(ivs: StatTuple, system: StatSystem): TypeSlug {
  let index: number;
  if (system === 'gen12') {
    const dvs = gen12Dvs(ivs);
    index = ((dvs[1] & 3) << 2) | (dvs[2] & 3);
  } else {
    const bit = (i: number) => clamp(ivs[i] ?? MAX_IV, 0, MAX_IV) & 1;
    const bits =
      bit(0) | (bit(1) << 1) | (bit(2) << 2) | (bit(5) << 3) | (bit(3) << 4) | (bit(4) << 5);
    index = Math.floor((bits * 15) / 63);
  }
  return HIDDEN_POWER_TYPES[index] ?? 'dark';
}

/**
 * Pokémon Showdown's canonical IVs for a Hidden Power type: perfect IVs with the fewest
 * reductions (to 30, or DVs to 12–14 in Gen 2). `null` for Normal and Fairy.
 */
export function hiddenPowerIvs(type: TypeSlug, system: StatSystem): StatTuple | null {
  const index = HIDDEN_POWER_TYPES.indexOf(type);
  if (index === -1) return null;
  if (system === 'gen12') {
    // The two low bits of Atk/Def must equal the type's index bits; 12–15 keep the DVs maximal.
    const atk = 12 + (index >> 2);
    const def = 12 + (index & 3);
    return gen12Dvs([MAX_DV, atk, def, MAX_DV, MAX_DV, MAX_DV]);
  }
  const reductions = HIDDEN_POWER_REDUCTIONS[index] ?? [];
  return mapStats((i) => (reductions.includes(i) ? MAX_IV - 1 : MAX_IV));
}

/** Stat indexes Showdown lowers to 30 for each Hidden Power type (in `HIDDEN_POWER_TYPES` order). */
const HIDDEN_POWER_REDUCTIONS: readonly (readonly number[])[] = [
  [2, 3, 4, 5], // fighting: Def, SpA, SpD, Spe
  [0, 1, 2, 3, 4], // flying: HP, Atk, Def, SpA, SpD
  [2, 3, 4], // poison: Def, SpA, SpD
  [3, 4], // ground: SpA, SpD
  [2, 4, 5], // rock: Def, SpD, Spe
  [1, 2, 4], // bug: Atk, Def, SpD
  [2, 4], // ghost: Def, SpD
  [4], // steel: SpD
  [1, 3, 5], // fire: Atk, SpA, Spe
  [1, 2, 3], // water: Atk, Def, SpA
  [1, 3], // grass: Atk, SpA
  [3], // electric: SpA
  [1, 5], // psychic: Atk, Spe
  [1, 2], // ice: Atk, Def
  [1], // dragon: Atk
  [], // dark
];
