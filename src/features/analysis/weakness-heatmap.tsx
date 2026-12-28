import { TriangleAlertIcon } from 'lucide-react';
import { useMemo } from 'react';

import { defensiveProfile, type GameContext, type TeamMember } from '@/domain';
import { cn } from '@/lib/cn';
import { Sprite, TypeBadge, typeLabel } from '@/ui';

import {
  describeMultiplier,
  formatMultiplier,
  multiplierTone,
  TONE_CLASS,
  TONE_LEGEND,
} from './format';
import { battlerOf, memberName } from './model';
import { Panel } from './panel';

export interface WeaknessHeatmapProps {
  members: readonly TeamMember[];
  ctx: GameContext;
}

function weakTotalClass(weak: number) {
  if (weak >= 3) return TONE_CLASS.double;
  if (weak === 2) return TONE_CLASS.weak;
  return 'text-muted';
}

/**
 * Damage each member takes from each attacking type of the game's generation (abilities
 * included), with team totals. A real table: row and column headers are scoped, every cell
 * prints its multiplier and carries full text for screen readers.
 */
export function WeaknessHeatmap({ members, ctx }: WeaknessHeatmapProps) {
  const profile = useMemo(() => defensiveProfile(members, ctx), [members, ctx]);
  const names = members.map((m) => memberName(m, ctx));
  const shared = new Set(profile.sharedWeaknesses);

  return (
    <Panel
      label="Defense"
      title="Weakness heatmap"
      description={
        profile.sharedWeaknesses.length === 0
          ? 'No attacking type hits three or more members super-effectively.'
          : `Shared weaknesses: ${profile.sharedWeaknesses.map(typeLabel).join(', ')}.`
      }
      actions={<Legend />}
    >
      {/* `relative` keeps the absolutely positioned sr-only text inside the scroll area. */}
      <div className="relative -mx-1 overflow-x-auto px-1 pb-1">
        <table className="w-full min-w-[34rem] border-separate border-spacing-[3px] text-sm">
          <caption className="sr-only">
            Damage multiplier each team member takes from each attacking type in {ctx.game.name},
            with the number of members weak to and resisting each type.
          </caption>
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-10 w-28 bg-surface text-left align-bottom">
                <span className="section-label">Attack</span>
              </th>
              {members.map((member, i) => {
                const entry = battlerOf(member, ctx);
                return (
                  <th key={member.uid} scope="col" className="min-w-11 px-0.5 align-bottom">
                    <span className="flex flex-col items-center gap-0.5">
                      <Sprite
                        pokemonId={entry?.id ?? member.pokemonId}
                        shiny={member.shiny}
                        alt=""
                        size={40}
                      />
                      <span className="block max-w-16 truncate text-2xs font-medium text-muted">
                        {names[i]}
                      </span>
                    </span>
                  </th>
                );
              })}
              <th scope="col" className="w-14 align-bottom">
                <span className="section-label">Weak</span>
              </th>
              <th scope="col" className="w-14 align-bottom">
                <span className="section-label">Resist</span>
              </th>
              <th scope="col" className="w-14 align-bottom">
                <span className="section-label">Immune</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {profile.rows.map((row) => {
              const isShared = shared.has(row.attacker);
              return (
                <tr key={row.attacker} data-shared={isShared || undefined}>
                  <th
                    scope="row"
                    className={cn(
                      'sticky left-0 z-10 rounded-sm bg-surface pr-1 text-left font-normal',
                      isShared && 'bg-accent-soft shadow-[inset_3px_0_0_var(--accent)]',
                    )}
                  >
                    <span className="flex items-center gap-1.5 py-0.5 pl-1.5">
                      <TypeBadge type={row.attacker} size="sm" variant="solid" />
                      {isShared && (
                        <>
                          <TriangleAlertIcon aria-hidden className="size-3.5 text-accent-text" />
                          <span className="sr-only">(shared weakness)</span>
                        </>
                      )}
                    </span>
                  </th>
                  {row.perMember.map((x, i) => {
                    const tone = multiplierTone(x);
                    return (
                      <td
                        key={members[i]?.uid ?? i}
                        className={cn(
                          'h-8 rounded-[6px] text-center numeric text-sm font-semibold',
                          TONE_CLASS[tone],
                          tone === 'neutral' && 'shadow-[inset_0_0_0_1px_var(--border-subtle)]',
                        )}
                      >
                        <span aria-hidden>{formatMultiplier(x)}</span>
                        <span className="sr-only">
                          {names[i]}: {describeMultiplier(x)}
                        </span>
                      </td>
                    );
                  })}
                  <td
                    className={cn(
                      'rounded-[6px] text-center numeric font-semibold',
                      weakTotalClass(row.weak),
                    )}
                  >
                    {row.weak}
                    <span className="sr-only"> weak</span>
                  </td>
                  <td
                    className={cn(
                      'rounded-[6px] text-center numeric font-semibold',
                      row.resist > 0 ? TONE_CLASS.half : 'text-muted',
                    )}
                  >
                    {row.resist}
                    <span className="sr-only"> resist</span>
                  </td>
                  <td
                    className={cn(
                      'rounded-[6px] text-center numeric font-semibold',
                      row.immune > 0 ? TONE_CLASS.immune : 'text-muted',
                    )}
                  >
                    {row.immune}
                    <span className="sr-only"> immune</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function Legend() {
  return (
    <ul aria-label="Legend" className="flex flex-wrap items-center gap-1">
      {TONE_LEGEND.map(({ tone, label }) => (
        <li
          key={tone}
          className={cn(
            'flex h-6 min-w-8 items-center justify-center rounded-[6px] px-1.5 numeric text-xs font-semibold',
            TONE_CLASS[tone],
            tone === 'neutral' && 'shadow-[inset_0_0_0_1px_var(--border-subtle)]',
          )}
        >
          {label}
        </li>
      ))}
    </ul>
  );
}
