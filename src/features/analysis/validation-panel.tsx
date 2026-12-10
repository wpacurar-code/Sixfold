import { Link } from '@tanstack/react-router';
import { CircleAlertIcon, CircleCheckIcon, PencilIcon, TriangleAlertIcon } from 'lucide-react';
import { useMemo } from 'react';

import { validateTeam, type GameContext, type Issue, type Team } from '@/domain';
import { Sprite } from '@/ui';

import { battlerOf, memberName } from './model';
import { Panel } from './panel';

export interface ValidationPanelProps {
  team: Team;
  ctx: GameContext;
}

function IssueLine({ issue }: { issue: Issue }) {
  const Icon = issue.severity === 'error' ? CircleAlertIcon : TriangleAlertIcon;
  return (
    <li className="flex items-start gap-2 text-sm">
      <Icon
        aria-hidden
        className={
          issue.severity === 'error'
            ? 'mt-0.5 size-4 shrink-0 text-danger'
            : 'mt-0.5 size-4 shrink-0 text-warning'
        }
      />
      <span className="text-fg">
        <span className="sr-only">{issue.severity === 'error' ? 'Error: ' : 'Warning: '}</span>
        {issue.message}
      </span>
    </li>
  );
}

/** Legality problems from `validateTeam`, grouped by member, each linking to its editor. */
export function ValidationPanel({ team, ctx }: ValidationPanelProps) {
  const issues = useMemo(() => validateTeam(team, ctx), [team, ctx]);
  const teamIssues = issues.filter((issue) => issue.memberUid === undefined);
  const groups = team.members.flatMap((member) => {
    const own = issues.filter((issue) => issue.memberUid === member.uid);
    return own.length === 0 ? [] : [{ member, issues: own }];
  });
  const errors = issues.filter((issue) => issue.severity === 'error').length;
  const warnings = issues.length - errors;

  return (
    <Panel
      label="Legality"
      title="Validation"
      description={
        issues.length === 0
          ? `Every set is legal in ${ctx.game.name}.`
          : [
              errors > 0 ? `${errors} error${errors === 1 ? '' : 's'}` : null,
              warnings > 0 ? `${warnings} warning${warnings === 1 ? '' : 's'}` : null,
            ]
              .filter(Boolean)
              .join(' · ')
      }
    >
      {issues.length === 0 ? (
        <p className="flex items-center gap-2 rounded-md bg-success-soft px-3 py-2.5 text-sm text-success">
          <CircleCheckIcon aria-hidden className="size-4" />
          No problems found.
        </p>
      ) : (
        <ul className="grid gap-3">
          {groups.map(({ member, issues: own }) => {
            const name = memberName(member, ctx);
            return (
              <li key={member.uid} className="rounded-md border border-subtle p-3">
                <div className="flex items-center gap-2">
                  <Sprite
                    pokemonId={battlerOf(member, ctx)?.id ?? member.pokemonId}
                    alt=""
                    size={32}
                  />
                  <p className="min-w-0 flex-1 truncate text-sm font-semibold text-fg">{name}</p>
                  <Link
                    to="/teams/$teamId/build"
                    params={{ teamId: team.id }}
                    search={{ edit: member.uid }}
                    className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-sm font-medium text-accent-text hover:bg-accent-soft"
                  >
                    <PencilIcon aria-hidden className="size-3.5" />
                    Edit<span className="sr-only"> {name}</span>
                  </Link>
                </div>
                <ul className="mt-2 grid gap-1.5 pl-1">
                  {own.map((issue) => (
                    <IssueLine key={`${issue.code}-${issue.index ?? ''}`} issue={issue} />
                  ))}
                </ul>
              </li>
            );
          })}
          {teamIssues.length > 0 && (
            <li className="rounded-md border border-subtle p-3">
              <p className="text-sm font-semibold text-fg">Team</p>
              <ul className="mt-2 grid gap-1.5 pl-1">
                {teamIssues.map((issue) => (
                  <IssueLine key={`${issue.code}-${issue.message}`} issue={issue} />
                ))}
              </ul>
            </li>
          )}
        </ul>
      )}
    </Panel>
  );
}
