import { CircleAlertIcon, CircleCheckIcon, TriangleAlertIcon } from 'lucide-react';

import type { GameContext, InsightTone, TeamMember, TeamSummary } from '@/domain';
import { cn } from '@/lib/cn';
import { SectionLabel, Sprite } from '@/ui';

import { battlerOf, memberName, ROLE_LABELS } from './model';

const TONE = {
  bad: {
    icon: CircleAlertIcon,
    label: 'Problem',
    className: 'border-danger/25 bg-danger-soft text-danger',
  },
  warn: {
    icon: TriangleAlertIcon,
    label: 'Watch out',
    className: 'border-warning/25 bg-warning-soft text-warning',
  },
  good: {
    icon: CircleCheckIcon,
    label: 'Strength',
    className: 'border-success/25 bg-success-soft text-success',
  },
} as const satisfies Record<InsightTone, unknown>;

export interface InsightsProps {
  members: readonly TeamMember[];
  ctx: GameContext;
  summary: TeamSummary;
}

/** The summary's insights as tone-coloured cards, plus average BST and each member's role. */
export function Insights({ members, ctx, summary }: InsightsProps) {
  const byUid = new Map(members.map((m) => [m.uid, m]));
  return (
    <section aria-label="Insights" className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <ul className="grid content-start gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {summary.insights.map((insight) => {
          const tone = TONE[insight.tone];
          const Icon = tone.icon;
          return (
            <li
              key={insight.text}
              className={cn(
                'flex items-start gap-2.5 rounded-md border px-3 py-2.5',
                tone.className,
              )}
            >
              <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
              <p className="text-sm font-medium text-fg">
                <span className="sr-only">{tone.label}: </span>
                {insight.text}
              </p>
            </li>
          );
        })}
      </ul>
      <div className="rounded-md border border-subtle bg-surface p-3 shadow-raised">
        <div className="flex items-baseline justify-between">
          <SectionLabel>Roles</SectionLabel>
          <p className="text-xs text-muted">
            Avg BST{' '}
            <span className="numeric text-md font-semibold text-fg">{summary.averageBst}</span>
          </p>
        </div>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {summary.roles.map(({ memberUid, role }) => {
            const member = byUid.get(memberUid);
            if (!member) return null;
            return (
              <li
                key={memberUid}
                className="inline-flex h-7 items-center gap-1 rounded-full border border-subtle bg-surface-2 pr-2.5 pl-0.5 text-xs font-medium text-fg"
                title={memberName(member, ctx)}
              >
                <Sprite
                  pokemonId={battlerOf(member, ctx)?.id ?? member.pokemonId}
                  shiny={member.shiny}
                  alt={memberName(member, ctx)}
                  size={24}
                />
                {ROLE_LABELS[role]}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
