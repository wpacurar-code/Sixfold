/**
 * Pure view-model helpers for the team dock: what each slot shows, the compact live summary,
 * list edits used by undo, and the screen-reader announcements for drag and drop.
 */
import type { Item, TypeSlug, Types } from '@/data/schema';
import {
  battlingEntry,
  defensiveProfile,
  MAX_TEAM_SIZE,
  offensiveCoverage,
  damagingMoves,
  resolveMove,
  resolvePokemon,
  typeName,
  validateMember,
  type GameContext,
  type InsightTone,
  type Issue,
  type TeamMember,
} from '@/domain';

export interface SlotInfo {
  readonly uid: string;
  /** Nickname, else the Pokémon's display name. */
  readonly title: string;
  /** Species display name (e.g. "Alolan Raichu"); equals `title` without a nickname. */
  readonly speciesName: string;
  /** Sprite id: the battling form (legal Mega / Gigantamax form), else the member itself. */
  readonly spriteId: number;
  /** Types of the battling form. */
  readonly types: Types | null;
  readonly item: Item | null;
  /** Type of each of the four move slots (`null` when empty or unknown). */
  readonly moveTypes: readonly (TypeSlug | null)[];
  readonly moveNames: readonly string[];
  readonly errors: readonly Issue[];
  readonly warnings: readonly Issue[];
}

/** Everything a dock slot renders for a member, resolved for the game. */
export function slotInfo(member: TeamMember, ctx: GameContext): SlotInfo {
  const entry = ctx.data.pokemon.get(member.pokemonId);
  const speciesName = entry?.displayName ?? `Pokémon #${member.pokemonId}`;
  const battler = battlingEntry(member, ctx);
  const moves = member.moves.map((id) => (id === null ? undefined : ctx.data.moves.get(id)));
  const issues = validateMember(member, ctx);
  return {
    uid: member.uid,
    title: member.nickname ?? speciesName,
    speciesName,
    spriteId: battler?.id ?? member.pokemonId,
    types: battler ? resolvePokemon(battler, ctx.game).types : null,
    item: member.itemId === null ? null : (ctx.data.items.get(member.itemId) ?? null),
    moveTypes: moves.map((move) => (move ? resolveMove(move, ctx.game).type : null)),
    moveNames: moves.flatMap((move) => (move ? [move.name] : [])),
    errors: issues.filter((issue) => issue.severity === 'error'),
    warnings: issues.filter((issue) => issue.severity === 'warning'),
  };
}

/** "Chompy (Garchomp)" or "Garchomp": how announcements and labels name a member. */
export const slotName = (info: Pick<SlotInfo, 'title' | 'speciesName'>): string =>
  info.title === info.speciesName ? info.title : `${info.title} (${info.speciesName})`;

export interface DockInsight {
  readonly tone: InsightTone;
  readonly text: string;
}

const MAX_DOCK_INSIGHTS = 2;

/**
 * A compact, at-most-two-line live summary for the dock header, most severe first:
 * - the worst shared weakness ("3 weak to Ground"), else "No shared weaknesses";
 * - offensive gaps ("Ice uncovered", "4 types uncovered"), or "No moves yet".
 * Empty for an empty team.
 */
export function dockInsights(members: readonly TeamMember[], ctx: GameContext): DockInsight[] {
  if (members.length === 0) return [];
  const name = (type: TypeSlug) => typeName(ctx.data.typeChart, type);
  const insights: DockInsight[] = [];

  const profile = defensiveProfile(members, ctx);
  const worst = profile.rows
    .filter((row) => profile.sharedWeaknesses.includes(row.attacker))
    .toSorted((a, b) => b.weak - a.weak || a.resist + a.immune - (b.resist + b.immune))[0];
  insights.push(
    worst
      ? { tone: 'bad', text: `${worst.weak} weak to ${name(worst.attacker)}` }
      : { tone: 'good', text: 'No shared weaknesses' },
  );

  if (damagingMoves(members, ctx).length === 0) {
    insights.push({ tone: 'warn', text: 'No attacking moves yet' });
  } else {
    const { uncovered } = offensiveCoverage(members, ctx);
    const [first] = uncovered;
    insights.push(
      first === undefined
        ? { tone: 'good', text: 'Full type coverage' }
        : uncovered.length === 1
          ? { tone: 'warn', text: `${name(first)} uncovered` }
          : { tone: 'warn', text: `${uncovered.length} types uncovered` },
    );
  }

  const rank: Readonly<Record<InsightTone, number>> = { bad: 0, warn: 1, good: 2 };
  return insights.toSorted((a, b) => rank[a.tone] - rank[b.tone]).slice(0, MAX_DOCK_INSIGHTS);
}

/**
 * `members` with `member` inserted at `index` (clamped). Unchanged when the member is already
 * there or the team is full: an undo must never push a team past six.
 */
export function insertMember(
  members: readonly TeamMember[],
  member: TeamMember,
  index: number,
): readonly TeamMember[] {
  if (members.length >= MAX_TEAM_SIZE || members.some((m) => m.uid === member.uid)) return members;
  const next = members.slice();
  next.splice(Math.max(0, Math.min(index, next.length)), 0, member);
  return next;
}

/** Drag-and-drop announcements (dnd-kit `accessibility.announcements`), by Pokémon name. */
export interface ReorderAnnouncer {
  start: (name: string, from: number, total: number) => string;
  over: (name: string, to: number, total: number) => string;
  end: (name: string, to: number, total: number) => string;
  cancel: (name: string, from: number) => string;
}

export const reorderAnnouncer: ReorderAnnouncer = {
  start: (name, from, total) => `Picked up ${name}, slot ${from + 1} of ${total}.`,
  over: (name, to, total) => `${name} moved to slot ${to + 1} of ${total}.`,
  end: (name, to, total) => `${name} dropped in slot ${to + 1} of ${total}.`,
  cancel: (name, from) => `Reordering cancelled. ${name} returned to slot ${from + 1}.`,
};

export const REORDER_INSTRUCTIONS =
  'To reorder, press Space or Enter on a drag handle, use the arrow keys to move the Pokémon, then press Space or Enter to drop it, or Escape to cancel.';
