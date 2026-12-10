import type { PokemonEntry, TypeSlug } from '@/data/schema';
import { defensiveProfile, type DefensiveRow } from '@/domain/analysis/defense';
import { defenseMultiplier } from '@/domain/analysis/matchups';
import { damagingMoves, offensiveCoverage } from '@/domain/analysis/offense';
import type { GameContext } from '@/domain/context';
import { baseStatTotal, resolvePokemon, type ResolvedPokemon } from '@/domain/game/resolve';
import { FULL_POOL, isFullyEvolved, poolEntries } from '@/domain/pool/availability';
import type { TeamMember } from '@/domain/team/model';
import { matchup, typeName } from '@/domain/types/effectiveness';

export type Reason =
  | { readonly kind: 'resists'; readonly type: string; readonly count: number }
  | { readonly kind: 'immune'; readonly type: string }
  | { readonly kind: 'covers'; readonly type: string }
  | { readonly kind: 'stats'; readonly text: string };

export interface Suggestion {
  readonly pokemonId: number;
  readonly score: number;
  readonly reasons: readonly Reason[];
}

export interface SuggestOptions {
  /** Candidate pool (already filtered by the UI); defaults to the full game pool. */
  readonly candidates?: readonly PokemonEntry[];
  readonly limit?: number;
  /** Exclude legendaries/mythicals (default false). */
  readonly excludeRestricted?: boolean;
}

/** Scoring weights; reasons are ranked by the same contributions. */
const WEIGHT = {
  /** Per member weak to the type, when the candidate is immune. */
  immune: 3,
  /** Per member weak to the type, when the candidate resists. */
  resist: 2,
  /** Per member weak to the type, when the candidate is weak too. */
  alsoWeak: -1.5,
  /** Per uncovered type the candidate's STAB hits super-effectively. */
  covers: 2,
  fullyEvolved: 1,
  /** BST bonus: (BST − 300) / 100, clamped to [0, 3]. */
  bstFloor: 300,
  bstScale: 100,
  bstMax: 3,
} as const;

const DEFAULT_LIMIT = 10;
const MAX_REASONS = 3;

interface Contribution {
  readonly score: number;
  readonly reason: Reason | null;
}

/** Attacking types the team is weak to more than it resists, with the net number of weak members. */
function pressure(rows: readonly DefensiveRow[]): { type: TypeSlug; weak: number }[] {
  return rows
    .filter((row) => row.weak > row.resist + row.immune)
    .map((row) => ({ type: row.attacker, weak: row.weak }));
}

function defensiveContributions(
  candidate: ResolvedPokemon,
  threats: readonly { type: TypeSlug; weak: number }[],
  ctx: GameContext,
): Contribution[] {
  const name = (t: TypeSlug) => typeName(ctx.data.typeChart, t);
  return threats.map(({ type, weak }): Contribution => {
    const factor = defenseMultiplier(type, candidate.types, candidate.abilities.primary, ctx);
    if (factor === 0)
      return { score: WEIGHT.immune * weak, reason: { kind: 'immune', type: name(type) } };
    if (factor < 1) {
      return {
        score: WEIGHT.resist * weak,
        reason: { kind: 'resists', type: name(type), count: weak },
      };
    }
    return { score: factor > 1 ? WEIGHT.alsoWeak * weak : 0, reason: null };
  });
}

function coverageContributions(
  candidate: ResolvedPokemon,
  uncovered: readonly TypeSlug[],
  ctx: GameContext,
): Contribution[] {
  const { typeChart } = ctx.data;
  const gen = ctx.game.generation;
  return uncovered
    .filter((defender) =>
      candidate.types.some((stab) => matchup(typeChart, gen, stab, defender) >= 2),
    )
    .map((defender) => ({
      score: WEIGHT.covers,
      reason: { kind: 'covers', type: typeName(typeChart, defender) },
    }));
}

function statContribution(candidate: ResolvedPokemon, ctx: GameContext): Contribution {
  const bst = baseStatTotal(candidate.stats);
  const fullyEvolved = isFullyEvolved(candidate.entry, ctx);
  const bstBonus = Math.min(WEIGHT.bstMax, Math.max(0, (bst - WEIGHT.bstFloor) / WEIGHT.bstScale));
  return {
    score: bstBonus + (fullyEvolved ? WEIGHT.fullyEvolved : 0),
    reason: fullyEvolved ? { kind: 'stats', text: `BST ${bst}` } : null,
  };
}

/**
 * Ranks candidates by how well they patch the team's weaknesses (resisting or being immune to
 * types several members are weak to, weighted by that number; using the candidate's first
 * ability) and coverage gaps (the candidate's own types as a STAB proxy), with a small bonus for
 * fully evolved / higher BST. Species already on the team are skipped. Deterministic: ties break
 * by pokemon id. Each suggestion carries at most three reasons, strongest first.
 */
export function suggest(
  members: readonly TeamMember[],
  ctx: GameContext,
  opts: SuggestOptions = {},
): Suggestion[] {
  const onTeam = new Set(
    members.flatMap((m) => ctx.data.pokemon.get(m.pokemonId)?.speciesId ?? []),
  );
  const threats = pressure(defensiveProfile(members, ctx).rows);
  // Coverage gaps only mean something once the team has attacks.
  const hasAttacks = damagingMoves(members, ctx).length > 0;
  const uncovered = hasAttacks ? offensiveCoverage(members, ctx).uncovered : [];
  const candidates = (opts.candidates ?? poolEntries(ctx, FULL_POOL)).filter(
    (entry) =>
      !entry.battleOnly &&
      !onTeam.has(entry.speciesId) &&
      !(opts.excludeRestricted && (entry.isLegendary || entry.isMythical)),
  );

  return candidates
    .map((entry): Suggestion => {
      const candidate = resolvePokemon(entry, ctx.game);
      const typed = [
        ...defensiveContributions(candidate, threats, ctx),
        ...coverageContributions(candidate, uncovered, ctx),
      ];
      const stats = statContribution(candidate, ctx);
      const score = [...typed, stats].reduce((sum, c) => sum + c.score, 0);
      const reasons = [
        ...typed.filter((c) => c.reason !== null).toSorted((a, b) => b.score - a.score),
        ...(stats.reason ? [stats] : []),
      ]
        .flatMap((c) => (c.reason ? [c.reason] : []))
        .slice(0, MAX_REASONS);
      return { pokemonId: entry.id, score: Math.round(score * 100) / 100, reasons };
    })
    .sort((a, b) => b.score - a.score || a.pokemonId - b.pokemonId)
    .slice(0, opts.limit ?? DEFAULT_LIMIT);
}
