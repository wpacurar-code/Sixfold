import { ChevronsDownIcon, ChevronsUpIcon } from 'lucide-react';
import { useMemo, useState } from 'react';

import { STAT_KEYS, type StatTuple } from '@/data/schema';
import {
  getNature,
  resolvePokemon,
  type GameContext,
  type TeamMember,
  type TeamSummary,
} from '@/domain';
import { cn } from '@/lib/cn';
import { Sprite, StatBar, StatHex, ToggleGroup, ToggleGroupItem, type StatValues } from '@/ui';

import { battlerOf, memberName, speedTiers } from './model';
import { Panel } from './panel';

const toValues = (stats: StatTuple): StatValues => ({
  hp: stats[0],
  atk: stats[1],
  def: stats[2],
  spa: stats[3],
  spd: stats[4],
  spe: stats[5],
});

/** Outer ring of the hexagon: base stats rarely exceed this, so the shape fills the chart. */
const HEX_FLOOR = 150;
const NONE = 'team';

export interface StatProfileProps {
  members: readonly TeamMember[];
  ctx: GameContext;
  summary: TeamSummary;
}

/** Average base stats as a hexagon, with any member overlaid for comparison, plus stat bars. */
export function StatProfile({ members, ctx, summary }: StatProfileProps) {
  const [selected, setSelected] = useState<string>(NONE);
  const bases = useMemo(
    () =>
      new Map(
        members.flatMap((m) => {
          const entry = battlerOf(m, ctx);
          return entry ? [[m.uid, resolvePokemon(entry, ctx.game).stats] as const] : [];
        }),
      ),
    [members, ctx],
  );
  const average = toValues(summary.averageBase);
  const selectedMember = members.find((m) => m.uid === selected);
  const compareStats = selectedMember ? bases.get(selectedMember.uid) : undefined;
  const compare = compareStats ? toValues(compareStats) : undefined;
  const max = Math.max(HEX_FLOOR, ...summary.averageBase, ...(compareStats ?? []));

  return (
    <Panel
      label="Stats"
      title="Team stat profile"
      description={`Average base stats across ${bases.size} Pokémon · average BST ${summary.averageBst}`}
    >
      <ToggleGroup
        type="single"
        aria-label="Overlay a member on the team average"
        value={selected}
        onValueChange={(value) => {
          setSelected(value === '' ? NONE : value);
        }}
        className="gap-1"
      >
        <ToggleGroupItem value={NONE} className="h-8">
          Team average
        </ToggleGroupItem>
        {members.map((m) => (
          <ToggleGroupItem
            key={m.uid}
            value={m.uid}
            aria-label={`Compare ${memberName(m, ctx)}`}
            className="size-8 px-0"
          >
            <Sprite
              pokemonId={battlerOf(m, ctx)?.id ?? m.pokemonId}
              shiny={m.shiny}
              alt=""
              size={28}
            />
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <div className="grid items-center gap-6 sm:grid-cols-[auto_minmax(0,1fr)]">
        <StatHex
          values={average}
          max={max}
          size={260}
          label="Team average base stats"
          className="mx-auto"
          {...(compare && selectedMember
            ? { compare, compareLabel: `${memberName(selectedMember, ctx)} base stats` }
            : {})}
        />
        <div className="grid gap-2">
          {STAT_KEYS.map((stat, i) => (
            <StatBar key={stat} stat={stat} value={summary.averageBase[i] ?? 0} max={max} />
          ))}
          {compare && selectedMember && (
            <p className="mt-1 flex items-center gap-2 text-xs text-muted">
              <span aria-hidden className="h-0 w-5 border-t border-dashed border-muted" />
              {memberName(selectedMember, ctx)} (dashed)
            </p>
          )}
        </div>
      </div>
    </Panel>
  );
}

export interface SpeedTiersProps {
  members: readonly TeamMember[];
  ctx: GameContext;
}

/** Members by final Speed (level, nature, EVs/IVs included), fastest first. */
export function SpeedTiers({ members, ctx }: SpeedTiersProps) {
  const tiers = useMemo(() => speedTiers(members, ctx), [members, ctx]);
  const fastest = Math.max(1, ...tiers.map((t) => t.speed));
  const { features } = ctx.game;

  return (
    <Panel
      label="Speed"
      title="Speed tiers"
      description="Final Speed with each member's level, nature and spread."
    >
      <ol className="grid gap-1.5">
        {tiers.map((tier, rank) => {
          const nature =
            features.natures && tier.member.nature !== null
              ? getNature(tier.member.nature).name
              : null;
          return (
            <li
              key={tier.member.uid}
              className="grid grid-cols-[1.5rem_2.5rem_minmax(0,1fr)_auto] items-center gap-2 rounded-md px-1 py-1 hover:bg-surface-2"
            >
              <span className="text-center numeric text-xs text-faint">{rank + 1}</span>
              <Sprite pokemonId={tier.spriteId} shiny={tier.member.shiny} alt="" size={40} />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-fg">{tier.name}</p>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-3">
                  <div
                    className="h-full rounded-full bg-stat-spe"
                    style={{ width: `${Math.round((tier.speed / fastest) * 100)}%` }}
                  />
                </div>
              </div>
              <div className="text-right">
                <p
                  className={cn(
                    'flex items-center justify-end gap-0.5 numeric text-md font-semibold',
                    tier.nature === 'up'
                      ? 'text-accent-text'
                      : tier.nature === 'down'
                        ? 'text-eff-quarter dark:text-eff-0'
                        : 'text-fg',
                  )}
                >
                  {tier.nature === 'up' && <ChevronsUpIcon aria-hidden className="size-3.5" />}
                  {tier.nature === 'down' && <ChevronsDownIcon aria-hidden className="size-3.5" />}
                  {tier.speed}
                  <span className="sr-only">
                    {' '}
                    Speed
                    {tier.nature
                      ? `, ${tier.nature === 'up' ? 'raised' : 'lowered'} by nature`
                      : ''}
                  </span>
                </p>
                <p className="text-2xs text-muted">
                  Lv {tier.member.level}
                  {nature && ` · ${nature}`}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}
