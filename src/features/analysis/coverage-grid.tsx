import { useMemo } from 'react';

import { offensiveCoverage, type GameContext, type TeamMember } from '@/domain';
import { cn } from '@/lib/cn';
import { Popover, PopoverContent, PopoverTrigger, Sprite, typeLabel, TypeDot } from '@/ui';

import { formatMultiplier } from './format';
import { battlerOf, memberName } from './model';
import { Panel } from './panel';

export interface CoverageGridProps {
  members: readonly TeamMember[];
  ctx: GameContext;
}

interface Provider {
  readonly key: string;
  readonly member: TeamMember;
  readonly memberName: string;
  readonly moveName: string;
  readonly spriteId: number;
}

const MAX_FACES = 3;

/** Best multiplier the team's damaging moves reach against each single type. */
export function CoverageGrid({ members, ctx }: CoverageGridProps) {
  const coverage = useMemo(() => offensiveCoverage(members, ctx), [members, ctx]);
  const byUid = new Map(members.map((m) => [m.uid, m]));
  const covered = coverage.cells.length - coverage.uncovered.length;

  return (
    <Panel
      label="Offense"
      title="Coverage"
      description={`${covered} of ${coverage.cells.length} types hit super-effectively. Select a tile for the moves.`}
    >
      <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
        {coverage.cells.map((cell) => {
          const providers = cell.by.flatMap((source): Provider[] => {
            const member = byUid.get(source.memberUid);
            const move = ctx.data.moves.get(source.moveId);
            if (!member || !move) return [];
            return [
              {
                key: `${member.uid}-${move.id}`,
                member,
                memberName: memberName(member, ctx),
                moveName: move.name,
                spriteId: battlerOf(member, ctx)?.id ?? member.pokemonId,
              },
            ];
          });
          const faces = [...new Map(providers.map((p) => [p.member.uid, p])).values()];
          const isCovered = cell.best >= 2;
          const label = typeLabel(cell.defender);
          const summary =
            cell.best === 0
              ? `${label}: no damaging move connects`
              : `${label}: best ${cell.best}× from ${providers.length} move${providers.length === 1 ? '' : 's'}`;
          return (
            <li key={cell.defender}>
              <Popover>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    data-type={cell.defender}
                    aria-label={summary}
                    className={cn(
                      'group flex h-[4.5rem] w-full cursor-pointer flex-col justify-between rounded-md border p-2 text-left transition-colors duration-120 ease-standard',
                      isCovered
                        ? 'border-transparent bg-type-soft hover:border-type'
                        : 'border-dashed border-warning/70 bg-warning-soft/40 hover:bg-warning-soft',
                    )}
                  >
                    <span className="flex items-center gap-1.5 text-2xs font-semibold tracking-[0.06em] text-type-ink uppercase">
                      <TypeDot type={cell.defender} decorative />
                      <span className={cn(!isCovered && 'text-fg')}>{label}</span>
                    </span>
                    <span className="flex items-end justify-between gap-1">
                      <span
                        className={cn(
                          'numeric text-lg leading-none font-semibold',
                          isCovered ? 'text-type-ink' : 'text-warning',
                        )}
                      >
                        {cell.best === 0 ? '—' : formatMultiplier(cell.best) || '1×'}
                      </span>
                      <span aria-hidden className="flex -space-x-2">
                        {faces.slice(0, MAX_FACES).map((p) => (
                          <Sprite
                            key={p.member.uid}
                            pokemonId={p.spriteId}
                            alt=""
                            size={22}
                            className="rounded-full bg-surface ring-1 ring-subtle"
                          />
                        ))}
                      </span>
                    </span>
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-64 p-3">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-fg">
                    <TypeDot type={cell.defender} decorative />
                    vs {label}
                    <span className="ml-auto numeric text-muted">
                      {cell.best === 0 ? 'no damage' : `${cell.best}×`}
                    </span>
                  </p>
                  {providers.length === 0 ? (
                    <p className="mt-2 text-sm text-muted">
                      {members.some((m) => m.moves.some((id) => id !== null))
                        ? 'None of the team’s damaging moves connect.'
                        : 'Add moves to see coverage.'}
                    </p>
                  ) : (
                    <ul className="mt-2 grid gap-1">
                      {providers.map((p) => (
                        <li key={p.key} className="flex items-center gap-2 text-sm">
                          <Sprite pokemonId={p.spriteId} alt="" size={24} />
                          <span className="truncate text-fg">{p.memberName}</span>
                          <span className="ml-auto truncate text-muted">{p.moveName}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {!isCovered && (
                    <p className="mt-2 border-t border-subtle pt-2 text-xs text-warning">
                      Nothing on the team hits {label} super-effectively.
                    </p>
                  )}
                </PopoverContent>
              </Popover>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
