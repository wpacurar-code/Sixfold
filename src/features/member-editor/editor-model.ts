/**
 * Pure view-model helpers for the member editor: which sections a game shows, why fields are
 * hidden, where each validation issue lives, and the stat-hexagon scale.
 */
import { STAT_KEYS, type Game, type StatKey, type StatTuple } from '@/data/schema';
import { STAT_SHORT_LABELS } from '@/ui';
import {
  calcStats,
  natureModifier,
  type Nature,
  type IssueField,
  type NatureSlug,
  type StatSystem,
} from '@/domain';

export type EditorSectionId = 'overview' | 'moves' | 'stats' | 'details';

export interface EditorSection {
  readonly id: EditorSectionId;
  readonly label: string;
}

/** DOM id of a section's heading anchor inside the sheet. */
export const sectionDomId = (id: EditorSectionId): string => `member-editor-${id}`;

/** Sections in scroll order; Details only exists where there is something to put in it. */
export function editorSections(game: Game): EditorSection[] {
  return [
    { id: 'overview', label: 'Overview' },
    { id: 'moves', label: 'Moves' },
    { id: 'stats', label: 'Stats' },
    ...(game.features.tera ? [{ id: 'details', label: 'Details' } as const] : []),
  ];
}

/** Which section shows (and fixes) an issue on `field`. */
export function sectionForField(field: IssueField): EditorSectionId {
  switch (field) {
    case 'moves':
      return 'moves';
    case 'nature':
    case 'evs':
    case 'ivs':
      return 'stats';
    case 'teraType':
      return 'details';
    case 'pokemon':
    case 'level':
    case 'ability':
    case 'item':
    case 'battleForm':
    case 'team':
      return 'overview';
  }
}

/** "a", "a or b", "a, b or c". */
function orList(parts: readonly string[]): string {
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} or ${parts.at(-1) ?? ''}`;
}

/**
 * One muted sentence naming the editor fields the game lacks, e.g. "Red & Blue has no
 * abilities, natures or held items." `null` when the game supports all of them.
 */
export function missingFeaturesNote(game: Game): string | null {
  const { features } = game;
  const missing = [
    !features.abilities && 'abilities',
    !features.natures && 'natures',
    !features.heldItems && 'held items',
  ].filter((part): part is string => part !== false);
  return missing.length === 0 ? null : `${game.name} has no ${orList(missing)}.`;
}

/** Why the EV/IV controls look the way they do in this stat system; `null` for modern. */
export function statSystemNote(game: Game): string | null {
  switch (game.features.statSystem) {
    case 'modern':
      return null;
    case 'gen12':
      return `${game.name} uses DVs (0–15) and stat experience, shown on Showdown's 0–252 scale with no total cap. The HP DV is derived from the others.`;
    case 'simplified':
      return `${game.name} has no EV or IV training, so stats assume perfect IVs and no EVs.`;
  }
}

const FULL_INVESTMENT_BASE = 180;

/**
 * The value at the stat hexagon's outer ring for a level: a base-180 stat with full investment
 * and a boosting nature. Fixed per level and system so the shape does not rescale while editing.
 */
export function hexScale(level: number, system: StatSystem): number {
  const base: StatTuple = [
    FULL_INVESTMENT_BASE,
    FULL_INVESTMENT_BASE,
    FULL_INVESTMENT_BASE,
    FULL_INVESTMENT_BASE,
    FULL_INVESTMENT_BASE,
    FULL_INVESTMENT_BASE,
  ];
  const stats = calcStats(
    base,
    {
      level,
      evs: [252, 252, 252, 252, 252, 252],
      ivs: system === 'gen12' ? [15, 15, 15, 15, 15, 15] : [31, 31, 31, 31, 31, 31],
      nature: 'adamant',
    },
    system,
  );
  return Math.max(1, stats[1]);
}

/** Base-stat hexagon ring, as in the Pokédex: few base stats pass it. */
const BASE_HEX_FLOOR = 200;

/** The value at the base-stat hexagon's outer ring: 200, or the highest stat if above it. */
export function baseHexScale(stats: StatTuple): number {
  return Math.max(BASE_HEX_FLOOR, ...stats);
}

export type StatRecord = Readonly<Record<StatKey, number>>;

export const toStatRecord = (stats: StatTuple): StatRecord => ({
  hp: stats[0],
  atk: stats[1],
  def: stats[2],
  spa: stats[3],
  spd: stats[4],
  spe: stats[5],
});

export type NatureMarks = Partial<Record<StatKey, 'up' | 'down'>>;

/** Nature arrows per stat (empty for neutral or no nature). */
export function natureMarks(nature: NatureSlug | null): NatureMarks {
  const marks: NatureMarks = {};
  for (const stat of STAT_KEYS) {
    const mod = natureModifier(nature, stat);
    if (mod === 110) marks[stat] = 'up';
    if (mod === 90) marks[stat] = 'down';
  }
  return marks;
}

/** Gender options a species allows: `genderRate` is the female ratio in eighths, -1 genderless. */
export function genderOptions(genderRate: number): readonly ('M' | 'F')[] {
  if (genderRate < 0) return [];
  if (genderRate === 0) return ['M'];
  if (genderRate === 8) return ['F'];
  return ['M', 'F'];
}

/** One line describing a nature: "+Atk −SpA" or "Neutral". */
export function natureEffectLabel(nature: Nature): string {
  if (nature.plus === null || nature.minus === null) return 'Neutral';
  return `+${STAT_SHORT_LABELS[nature.plus]} −${STAT_SHORT_LABELS[nature.minus]}`;
}
