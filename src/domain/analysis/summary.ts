import type { StatTuple, TypeSlug } from '@/data/schema';
import { defensiveProfile, type DefensiveProfile } from '@/domain/analysis/defense';
import { damagingMoves, offensiveCoverage } from '@/domain/analysis/offense';
import type { GameContext } from '@/domain/context';
import { baseStatTotal, resolvePokemon } from '@/domain/game/resolve';
import type { TeamMember } from '@/domain/team/model';
import { typeName } from '@/domain/types/effectiveness';

export type Role =
  | 'physical-sweeper'
  | 'special-sweeper'
  | 'mixed-attacker'
  | 'physical-wall'
  | 'special-wall'
  | 'tank'
  | 'speedster'
  | 'support';

export type InsightTone = 'good' | 'warn' | 'bad';

export interface Insight {
  readonly tone: InsightTone;
  readonly text: string;
}

export interface TeamSummary {
  /** Average resolved base stats across members (rounded). */
  readonly averageBase: StatTuple;
  readonly averageBst: number;
  readonly roles: readonly { readonly memberUid: string; readonly role: Role }[];
  /** Short human-readable insights, most important first, e.g. "3 members are weak to Ground". */
  readonly insights: readonly Insight[];
}

/** Thresholds of the role heuristic (base stats). */
const ROLE = {
  /** A stat at or above this counts as a strong attacking stat. */
  offense: 95,
  /** Speed at or above this makes an attacker a sweeper. */
  sweeperSpeed: 85,
  /** Average of HP/Def/SpD at or above this counts as bulky. */
  bulk: 85,
  /** Speed at or above this, without strong attack or bulk, makes a speedster. */
  speedster: 100,
  /** Atk and SpA within this margin make an attacker mixed. */
  mixedMargin: 10,
} as const;

const attackerRole = (atk: number, spa: number): Role => {
  if (Math.abs(atk - spa) <= ROLE.mixedMargin) return 'mixed-attacker';
  return atk > spa ? 'physical-sweeper' : 'special-sweeper';
};

/**
 * Heuristic role from base stats, first match wins:
 * 1. fast attacker (best attacking stat ≥ 95, Spe ≥ 85) → sweeper (physical/special, or mixed
 *    when Atk and SpA are within 10);
 * 2. strong attacker with bulk (HP/Def/SpD average ≥ 85) → tank;
 * 3. bulky → physical or special wall, by the higher defense;
 * 4. Spe ≥ 100 → speedster;
 * 5. slow strong attacker → sweeper by its attacking stat;
 * 6. otherwise → support.
 */
export function roleOf(stats: StatTuple): Role {
  const [hp, atk, def, spa, spd, spe] = stats;
  const offense = Math.max(atk, spa);
  const bulk = (hp + def + spd) / 3;
  if (offense >= ROLE.offense && spe >= ROLE.sweeperSpeed) return attackerRole(atk, spa);
  if (offense >= ROLE.offense && bulk >= ROLE.bulk) return 'tank';
  if (bulk >= ROLE.bulk) return def >= spd ? 'physical-wall' : 'special-wall';
  if (spe >= ROLE.speedster) return 'speedster';
  if (offense >= ROLE.offense) return attackerRole(atk, spa);
  return 'support';
}

const SPEED = { low: 70, high: 95 } as const;
const BST = { low: 400, high: 500 } as const;
const TONE_ORDER: Readonly<Record<InsightTone, number>> = { bad: 0, warn: 1, good: 2 };
const MAX_INSIGHTS = 6;

/** "Steel", "Steel or Fairy", "Steel, Fairy or Water", "Steel, Fairy and 3 more types". */
function listTypes(names: readonly string[]): string {
  if (names.length <= 1) return names.join('');
  if (names.length <= 3) return `${names.slice(0, -1).join(', ')} or ${names.at(-1) ?? ''}`;
  return `${names.slice(0, 2).join(', ')} and ${names.length - 2} more types`;
}

const plural = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`);

function defenseInsights(profile: DefensiveProfile, name: (t: TypeSlug) => string): Insight[] {
  const byWeakDesc = profile.rows.toSorted((a, b) => b.weak - a.weak);
  const shared = byWeakDesc.filter((row) => profile.sharedWeaknesses.includes(row.attacker));
  const unresisted = byWeakDesc.filter(
    (row) =>
      row.weak >= 2 &&
      row.resist + row.immune === 0 &&
      !profile.sharedWeaknesses.includes(row.attacker),
  );
  return [
    ...shared.map((row): Insight => ({
      tone: 'bad',
      text: `${plural(row.weak, 'member is', 'members are')} weak to ${name(row.attacker)}`,
    })),
    ...unresisted.map((row): Insight => ({
      tone: 'warn',
      text: `No ${name(row.attacker)} resist`,
    })),
    ...(shared.length === 0 ? [{ tone: 'good', text: 'No shared weaknesses' } as const] : []),
  ];
}

function offenseInsights(
  members: readonly TeamMember[],
  ctx: GameContext,
  name: (t: TypeSlug) => string,
): Insight[] {
  if (damagingMoves(members, ctx).length === 0)
    return [{ tone: 'warn', text: 'No damaging moves yet' }];
  const { uncovered } = offensiveCoverage(members, ctx);
  if (uncovered.length === 0)
    return [{ tone: 'good', text: 'Every type is hit super-effectively' }];
  return [
    { tone: 'warn', text: `Nothing hits ${listTypes(uncovered.map(name))} super-effectively` },
  ];
}

function statInsights(averageBase: StatTuple, averageBst: number): Insight[] {
  const speed = averageBase[5];
  const insights: Insight[] = [];
  if (speed < SPEED.low)
    insights.push({ tone: 'warn', text: `Team speed is low (avg base ${speed})` });
  if (speed >= SPEED.high)
    insights.push({ tone: 'good', text: `Team speed is high (avg base ${speed})` });
  if (averageBst < BST.low)
    insights.push({ tone: 'warn', text: `Low base stats (avg BST ${averageBst})` });
  if (averageBst >= BST.high)
    insights.push({ tone: 'good', text: `Strong base stats (avg BST ${averageBst})` });
  return insights;
}

/**
 * Average base stats, a heuristic role per member (see `roleOf`) and up to six insights ordered
 * by severity (bad, then warn, then good). Unknown pokemon are ignored; an empty team has no
 * insights.
 */
export function teamSummary(members: readonly TeamMember[], ctx: GameContext): TeamSummary {
  const known = members.flatMap((member) => {
    const entry = ctx.data.pokemon.get(member.pokemonId);
    return entry ? [{ member, stats: resolvePokemon(entry, ctx.game).stats }] : [];
  });
  const count = known.length;
  const average = (i: number) =>
    count === 0 ? 0 : Math.round(known.reduce((sum, k) => sum + (k.stats[i] ?? 0), 0) / count);
  const averageBase: StatTuple = [
    average(0),
    average(1),
    average(2),
    average(3),
    average(4),
    average(5),
  ];
  const averageBst =
    count === 0 ? 0 : Math.round(known.reduce((sum, k) => sum + baseStatTotal(k.stats), 0) / count);
  const roles = known.map((k) => ({ memberUid: k.member.uid, role: roleOf(k.stats) }));
  if (count === 0) return { averageBase, averageBst, roles, insights: [] };

  const name = (t: TypeSlug) => typeName(ctx.data.typeChart, t);
  const insights = [
    ...defenseInsights(defensiveProfile(members, ctx), name),
    ...offenseInsights(members, ctx, name),
    ...statInsights(averageBase, averageBst),
  ]
    .toSorted((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone])
    .slice(0, MAX_INSIGHTS);
  return { averageBase, averageBst, roles, insights };
}
