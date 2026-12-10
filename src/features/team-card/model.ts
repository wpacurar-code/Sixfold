/**
 * The team card's view model: everything the card prints, resolved for the team's game. Pure
 * and React-free so the card component stays declarative and the logic is unit-tested.
 */
import type { MoveCategory, StatTuple, TeraType, TypeSlug, Types } from '@/data/schema';
import {
  checkBattleForm,
  defensiveProfile,
  getNature,
  offensiveCoverage,
  resolveMove,
  resolvePokemon,
  type BattleStat,
  type GameContext,
  type TeamMember,
} from '@/domain';
import { finalStats } from '@/features/analysis/model';

export interface CardMove {
  readonly id: number;
  readonly name: string;
  readonly type: TypeSlug;
  readonly category: MoveCategory;
}

export interface CardMember {
  readonly uid: string;
  /** Artwork id: the battle form's when one is set and legal. */
  readonly artworkId: number;
  readonly shiny: boolean;
  /** Nickname, else the Pokémon's display name. */
  readonly name: string;
  /** Display name, when a nickname hides it. */
  readonly species: string | null;
  readonly dexNumber: number;
  readonly types: Types;
  /** Only in games with Terastallization. */
  readonly teraType: TeraType | null;
  /** `Mega`, `Gigantamax`, … when a battle form is set and legal. */
  readonly formLabel: string | null;
  readonly item: { readonly name: string; readonly slug: string } | null;
  readonly ability: string | null;
  readonly nature: {
    readonly name: string;
    readonly plus: BattleStat | null;
    readonly minus: BattleStat | null;
  } | null;
  readonly level: number;
  readonly moves: readonly CardMove[];
  readonly stats: StatTuple;
}

const FORM_LABELS = {
  mega: 'Mega',
  primal: 'Primal',
  gmax: 'Gigantamax',
  battle: 'Battle form',
} as const;

/** The card's view of one member; `null` for a Pokémon the dataset doesn't know. */
export function cardMember(member: TeamMember, ctx: GameContext): CardMember | null {
  const base = ctx.data.pokemon.get(member.pokemonId);
  const stats = finalStats(member, ctx);
  if (!base || !stats) return null;
  const { features } = ctx.game;
  const form = member.battleFormId === null ? null : checkBattleForm(member, ctx);
  const battler = form?.ok ? form.entry : base;
  const nickname = member.nickname?.trim() ?? '';
  const item =
    features.heldItems && member.itemId !== null ? ctx.data.items.get(member.itemId) : undefined;
  const ability =
    features.abilities && member.abilityId !== null
      ? ctx.data.abilities.get(member.abilityId)
      : undefined;
  const nature = features.natures && member.nature !== null ? getNature(member.nature) : null;

  return {
    uid: member.uid,
    artworkId: battler.id,
    shiny: member.shiny,
    name: nickname === '' ? base.displayName : nickname,
    species: nickname !== '' && nickname !== base.displayName ? base.displayName : null,
    dexNumber: base.nationalDex,
    types: resolvePokemon(battler, ctx.game).types,
    teraType: features.tera ? member.teraType : null,
    formLabel: form?.ok ? FORM_LABELS[form.form.kind] : null,
    item: item ? { name: item.name, slug: item.slug } : null,
    ability: ability?.name ?? null,
    nature: nature ? { name: nature.name, plus: nature.plus, minus: nature.minus } : null,
    level: member.level,
    moves: member.moves.flatMap((id): CardMove[] => {
      const move = id === null ? undefined : ctx.data.moves.get(id);
      if (!move) return [];
      const resolved = resolveMove(move, ctx.game);
      return [{ id: move.id, name: move.name, type: resolved.type, category: resolved.category }];
    }),
    stats,
  };
}

export interface CoverageSquare {
  readonly type: TypeSlug;
  readonly best: number;
}

export interface CardSummary {
  /** Shared weaknesses, most members weak first, at most three. */
  readonly weaknesses: readonly { readonly type: TypeSlug; readonly weak: number }[];
  readonly coverage: readonly CoverageSquare[];
  /** Defending types hit super-effectively. */
  readonly covered: number;
}

const MAX_WEAKNESSES = 3;

/** Footer data: top shared weaknesses and the best multiplier against each type. */
export function cardSummary(members: readonly TeamMember[], ctx: GameContext): CardSummary {
  const profile = defensiveProfile(members, ctx);
  const weaknesses = profile.rows
    .filter((row) => profile.sharedWeaknesses.includes(row.attacker))
    .toSorted((a, b) => b.weak - a.weak)
    .slice(0, MAX_WEAKNESSES)
    .map((row) => ({ type: row.attacker, weak: row.weak }));
  const coverage = offensiveCoverage(members, ctx).cells.map((cell) => ({
    type: cell.defender,
    best: cell.best,
  }));
  return { weaknesses, coverage, covered: coverage.filter((c) => c.best >= 2).length };
}
