import { Link, useParams } from '@tanstack/react-router';
import { lazy, Suspense, type ReactNode } from 'react';

import { Skeleton } from '@/ui';

import { loadTeamBar } from './load-team-bar';
import { TopBarActions } from './top-bar-actions';
import { useShellHotkeys } from './use-shell-hotkeys';
import { Wordmark } from './wordmark';

export const MAIN_CONTENT_ID = 'main';

/** Team routes only: loaded on demand, behind the Suspense skeleton below. */
const TeamBar = lazy(() => loadTeamBar().then((module) => ({ default: module.TeamBar })));

/** Top bar, main landmark and footer around every page. */
export function AppShell({ children }: { children: ReactNode }) {
  useShellHotkeys();
  const { teamId } = useParams({ strict: false });

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href={`#${MAIN_CONTENT_ID}`}
        className="fixed top-2 left-2 z-[60] -translate-y-16 rounded-md bg-accent px-3 py-2 text-sm font-medium text-accent-fg shadow-overlay transition-transform duration-120 ease-standard focus-visible:translate-y-0"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-subtle bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex min-h-14 max-w-[1600px] flex-wrap items-center gap-x-2 gap-y-1 px-3 md:flex-nowrap md:gap-x-3 md:px-6">
          <Link
            to="/"
            aria-label="Sixfold, your teams"
            className="-ml-1 flex h-9 items-center rounded-md px-1"
          >
            {/* On small tablets the team name needs the logotype's room. */}
            <Wordmark className={teamId && 'md:max-lg:[&>span]:sr-only'} />
          </Link>
          {teamId !== undefined ? (
            <Suspense fallback={<Skeleton className="h-7 w-48" />}>
              <TeamBar teamId={teamId} />
            </Suspense>
          ) : (
            <div className="flex-1" />
          )}
          <div className="flex items-center gap-0.5">
            <TopBarActions />
          </div>
        </div>
      </header>
      <main id={MAIN_CONTENT_ID} tabIndex={-1} className="flex flex-1 flex-col outline-none">
        {children}
      </main>
      <footer className="border-t border-subtle">
        <p className="mx-auto max-w-[1600px] px-4 py-4 text-xs text-muted md:px-6">
          Fan project. Not affiliated with Nintendo, Game Freak, Creatures or The Pokémon Company.
          Sprites © The Pokémon Company. Data:{' '}
          <a
            href="https://pokeapi.co"
            target="_blank"
            rel="noreferrer"
            className="underline decoration-strong underline-offset-2 hover:text-fg"
          >
            PokéAPI
          </a>{' '}
          (BSD-3).
        </p>
      </footer>
    </div>
  );
}
