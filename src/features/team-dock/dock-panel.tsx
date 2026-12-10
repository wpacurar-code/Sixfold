import { Link } from '@tanstack/react-router';
import {
  ActivityIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  IdCardIcon,
  TriangleAlertIcon,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { MAX_TEAM_SIZE, type InsightTone } from '@/domain';
import { useCurrentTeam } from '@/features/teams';
import { cn } from '@/lib/cn';
import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/ui';

import { dockInsights } from './dock-model';
import { DockList } from './dock-list';
import { useDockActions } from './use-dock-actions';

const TONE: Readonly<
  Record<InsightTone, { icon: typeof CircleAlertIcon; className: string; label: string }>
> = {
  bad: { icon: CircleAlertIcon, className: 'text-danger', label: 'Problem' },
  warn: { icon: TriangleAlertIcon, className: 'text-warning', label: 'Warning' },
  good: { icon: CircleCheckIcon, className: 'text-success', label: 'Good' },
};

export interface DockPanelProps {
  /** `sheet`: inside the mobile bottom sheet (leaves room for its close button). */
  readonly variant?: 'panel' | 'sheet';
  /** Mobile sheet: closes itself before navigating away. */
  readonly onNavigate?: () => void;
  readonly className?: string;
}

/** Header (count + live summary), the six slots and the footer. Shared by desktop and mobile. */
export function DockPanel({ variant = 'panel', onNavigate, className }: DockPanelProps) {
  const { team, ctx } = useCurrentTeam();
  const actions = useDockActions();
  const insights = useMemo(() => dockInsights(team.members, ctx), [team.members, ctx]);
  const count = team.members.length;

  return (
    <div className={cn('flex min-h-0 flex-col gap-3', className)}>
      <header className={cn('flex flex-col gap-1.5 px-0.5', variant === 'sheet' && 'pr-10')}>
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="section-label">Team</h2>
          <span className="numeric text-sm text-fg">
            <span aria-hidden>
              {count}
              <span className="text-faint">/{MAX_TEAM_SIZE}</span>
            </span>
            <span className="sr-only">
              {count} of {MAX_TEAM_SIZE} Pokémon
            </span>
          </span>
        </div>
        {insights.length > 0 ? (
          <ul aria-label="Team summary" className="flex flex-col gap-0.5">
            {insights.map((insight) => {
              const tone = TONE[insight.tone];
              const Icon = tone.icon;
              return (
                <li key={insight.text} className="flex items-center gap-1.5 text-xs text-muted">
                  <Icon aria-hidden className={cn('size-3.5 shrink-0', tone.className)} />
                  <span className="sr-only">{tone.label}: </span>
                  <span className="truncate">{insight.text}</span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-xs text-muted">Add Pokémon to see weaknesses and coverage.</p>
        )}
      </header>

      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 py-0.5">
        <DockList
          members={team.members}
          ctx={ctx}
          actions={actions}
          {...(onNavigate ? { onNavigate } : {})}
        />
      </div>

      <footer className="flex items-center justify-between gap-2 border-t border-subtle pt-2">
        <nav aria-label="Analyze and card" className="flex items-center gap-0.5">
          <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-xs">
            <Link to="/teams/$teamId/analysis" params={{ teamId: team.id }} onClick={onNavigate}>
              <ActivityIcon aria-hidden />
              Analyze
            </Link>
          </Button>
          <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-xs">
            <Link to="/teams/$teamId/card" params={{ teamId: team.id }} onClick={onNavigate}>
              <IdCardIcon aria-hidden />
              Card
            </Link>
          </Button>
        </nav>
        <ClearTeamButton disabled={count === 0} teamName={team.name} onConfirm={actions.clear} />
      </footer>
    </div>
  );
}

function ClearTeamButton({
  disabled,
  teamName,
  onConfirm,
}: {
  disabled: boolean;
  teamName: string;
  onConfirm: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button
        variant="ghost"
        size="sm"
        disabled={disabled}
        className="h-7 px-2 text-xs hover:text-danger"
        onClick={() => {
          setOpen(true);
        }}
      >
        Clear team
      </Button>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Clear the team?</DialogTitle>
          <DialogDescription>
            Every Pokémon in “{teamName}” will be removed. You can undo this right after.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <Button
            variant="danger"
            onClick={() => {
              setOpen(false);
              onConfirm();
            }}
          >
            Clear team
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
