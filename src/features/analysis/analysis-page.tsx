import { Link } from '@tanstack/react-router';
import { ActivityIcon, HammerIcon, IdCardIcon, Link2Icon } from 'lucide-react';
import { useMemo } from 'react';

import { MAX_TEAM_SIZE, teamSummary } from '@/domain';
import { openShareDialog, openShowdownImport, ShowdownMenu } from '@/features/import-export';
import { useCurrentTeam } from '@/features/teams';
import { Button, EmptyState, GameBadge, SectionLabel, Sprite } from '@/ui';

import { CoverageGrid } from './coverage-grid';
import { romanGeneration } from './format';
import { Insights } from './insights';
import { battlerOf, memberName } from './model';
import { SpeedTiers, StatProfile } from './stat-profile';
import { Suggestions } from './suggestions';
import { ValidationPanel } from './validation-panel';
import { WeaknessHeatmap } from './weakness-heatmap';

/** `/teams/$teamId/analysis`: defensive and offensive analysis, stats, suggestions, legality. */
export function AnalysisPage() {
  const { team, ctx } = useCurrentTeam();
  const summary = useMemo(() => teamSummary(team.members, ctx), [team.members, ctx]);
  const empty = team.members.length === 0;

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-4 py-6 md:px-6 md:py-8">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <SectionLabel>Analysis</SectionLabel>
          <h1 className="mt-1 truncate text-2xl font-semibold tracking-heading text-fg">
            {team.name}
          </h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted">
            <GameBadge
              name={ctx.game.name}
              shortName={ctx.game.shortName}
              accent={ctx.game.accent}
            />
            {ctx.game.name} · Generation {romanGeneration(ctx.game.generation)} ·{' '}
            {team.members.length}/{MAX_TEAM_SIZE} Pokémon
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ShowdownMenu team={team} ctx={ctx} />
          <Button
            variant="outline"
            size="sm"
            disabled={empty}
            onClick={() => {
              openShareDialog(team.id);
            }}
          >
            <Link2Icon aria-hidden />
            Share link
          </Button>
          <Button asChild variant="secondary" size="sm">
            <Link to="/teams/$teamId/card" params={{ teamId: team.id }}>
              <IdCardIcon aria-hidden />
              Team card
            </Link>
          </Button>
        </div>
      </header>

      {empty ? (
        <EmptyState
          icon={<ActivityIcon aria-hidden />}
          title="Nothing to analyse yet"
          description="Add Pokémon in the builder (or import a Showdown paste) to see weaknesses, coverage, speed tiers and suggestions."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild variant="primary">
                <Link to="/teams/$teamId/build" params={{ teamId: team.id }}>
                  <HammerIcon aria-hidden />
                  Open the builder
                </Link>
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  openShowdownImport(team.id);
                }}
              >
                Import from Showdown
              </Button>
            </div>
          }
          className="py-16"
        />
      ) : (
        <>
          <nav aria-label="Members">
            <ul className="flex flex-wrap gap-2">
              {team.members.map((member) => {
                const name = memberName(member, ctx);
                return (
                  <li key={member.uid}>
                    <Link
                      to="/teams/$teamId/build"
                      params={{ teamId: team.id }}
                      search={{ edit: member.uid }}
                      className="group flex items-center gap-2 rounded-full border border-subtle bg-surface py-1 pr-3.5 pl-1 text-sm font-medium text-fg shadow-raised transition-colors duration-120 ease-standard hover:border-strong hover:bg-surface-2"
                    >
                      <Sprite
                        pokemonId={battlerOf(member, ctx)?.id ?? member.pokemonId}
                        shiny={member.shiny}
                        alt=""
                        size={36}
                        className="transition-transform duration-200 ease-standard group-hover:scale-110"
                      />
                      <span className="max-w-[10rem] truncate">{name}</span>
                      <span className="sr-only">: edit</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <Insights members={team.members} ctx={ctx} summary={summary} />

          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            <WeaknessHeatmap members={team.members} ctx={ctx} />
            <div className="grid gap-6">
              <CoverageGrid members={team.members} ctx={ctx} />
              <ValidationPanel team={team} ctx={ctx} />
            </div>
          </div>

          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <StatProfile members={team.members} ctx={ctx} summary={summary} />
            <SpeedTiers members={team.members} ctx={ctx} />
          </div>

          <Suggestions />
        </>
      )}
    </div>
  );
}
