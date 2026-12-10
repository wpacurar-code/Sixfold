import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams, useRouter, useRouterState } from '@tanstack/react-router';
import { Command } from 'cmdk';
import { ChevronLeftIcon, SearchIcon } from 'lucide-react';
import { useMemo, useState, type KeyboardEvent } from 'react';

import { gameContextQuery, gamesQuery } from '@/data/queries';
import type { Game, PokemonEntry } from '@/data/schema';
import {
  createMember,
  FULL_POOL,
  isInPool,
  MAX_TEAM_SIZE,
  poolEntries,
  type GameContext,
} from '@/domain';
import { bindTeamActions, useTeam, useTeamHistory, useTeamsList } from '@/features/teams';
import { cn } from '@/lib/cn';
import { toast, useTheme } from '@/ui';

import { dispatchPaletteEvent, NEW_TEAM_EVENT } from './events';
import { applyThemePreference, findTeamNameField, focusTeamNameField } from './dom';
import { loadRecents, recordRecent, type Recent } from './recents';
import {
  availableCommands,
  COMMAND_GROUPS,
  teamSwitchCommands,
  viewOf,
  type CommandGroup,
  type NavTarget,
  type PaletteActions,
  type PaletteCommand,
  type PaletteContext,
} from './registry';
import { CommandRow, FooterHint, groupClass, PokemonRow, SearchInBuildRow } from './rows';
import { bestScore, pokemonKeywords, rankByQuery, searchPool } from './search';

export type PalettePage = 'root' | 'teams';

const TEAM_ROUTES = {
  build: '/teams/$teamId/build',
  analysis: '/teams/$teamId/analysis',
  card: '/teams/$teamId/card',
} as const;

const POKEMON_VALUE_PREFIX = 'pokemon:';
const RECENT_VALUE_PREFIX = 'recent:';
const SEARCH_IN_BUILD_VALUE = 'pokemon-search';
/** Matching saved teams listed on the root page; the full list is on the "teams" page. */
const MAX_TEAM_MATCHES = 5;

const selectGames = (file: { games: Game[] }): readonly Game[] => file.games;

interface CommandSection {
  readonly kind: 'commands';
  readonly group: CommandGroup;
  readonly commands: readonly PaletteCommand[];
  readonly score: number;
}
interface PokemonSection {
  readonly kind: 'pokemon';
  readonly entries: readonly PokemonEntry[];
  readonly score: number;
}
type Section = CommandSection | PokemonSection;

/** The team, game data and store bindings the palette needs from wherever it is opened. */
function useTeamScope() {
  // The palette is mounted at the root, above the team route's `CurrentTeamProvider`, so it
  // reads the route param and the store directly instead of `useCurrentTeam()`.
  const { teamId } = useParams({ strict: false });
  const team = useTeam(teamId) ?? null;
  // Route loaders have already fetched the game data; this only reads the cache.
  const { data: gameCtx = null } = useQuery({
    ...gameContextQuery(team?.game ?? ''),
    enabled: team !== null,
  });
  const ready = team !== null && gameCtx?.game.slug === team.game;
  return { team, gameCtx: ready ? gameCtx : null };
}

export function PaletteBody({
  page,
  onPageChange,
  onClose,
}: {
  page: PalettePage;
  onPageChange: (page: PalettePage) => void;
  /** Close the palette; `after` runs once it has closed (instead of restoring focus). */
  onClose: (after?: () => void) => void;
}) {
  const router = useRouter();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { team, gameCtx } = useTeamScope();
  const teams = useTeamsList();
  const history = useTeamHistory();
  const theme = useTheme();
  const { data: games } = useQuery({ ...gamesQuery(), select: selectGames });

  const [search, setSearch] = useState('');
  const [value, setValue] = useState('');
  const [recents] = useState<Recent[]>(() => loadRecents());
  // Checked once per opening: the field lives in the shell's top bar, outside React's view here.
  const [canFocusTeamName] = useState(() => findTeamNameField() !== null);

  const query = search.trim();

  const goTo = (target: NavTarget) => {
    if (target.to === 'home') {
      void navigate({ to: '/' });
    } else if (target.q === undefined) {
      void navigate({ to: TEAM_ROUTES[target.to], params: { teamId: target.teamId } });
    } else {
      // The builder owns (and validates) its search schema, so `q` is passed through the URL
      // with the router's own serializer rather than through route-typed search options.
      const { pathname: path } = router.buildLocation({
        to: TEAM_ROUTES[target.to],
        params: { teamId: target.teamId },
      });
      void navigate({ href: `${path}${router.options.stringifySearch({ q: target.q })}` });
    }
  };

  const actions: PaletteActions = {
    navigate: goTo,
    undo: history.undo,
    redo: history.redo,
    setTheme: applyThemePreference,
    emit: dispatchPaletteEvent,
    focusTeamName: () => {
      onClose(() => {
        focusTeamNameField();
      });
    },
    openTeamSwitcher: () => {
      setSearch('');
      onPageChange('teams');
    },
    newTeam: () => {
      void navigate({ to: '/' }).then(() => {
        // Let the home page commit (and subscribe) before asking it to open its dialog.
        requestAnimationFrame(() => {
          dispatchPaletteEvent(NEW_TEAM_EVENT);
        });
      });
    },
  };

  const ctx: PaletteContext = {
    view: viewOf(pathname),
    team,
    teams,
    canUndo: history.canUndo,
    canRedo: history.canRedo,
    theme,
    canFocusTeamName,
    gameName: (slug) => games?.find((game) => game.slug === slug)?.name ?? slug,
    actions,
  };

  const commands = availableCommands(ctx);
  const switchTargets = teamSwitchCommands(ctx);

  const pool = useMemo(() => (gameCtx ? poolEntries(gameCtx, FULL_POOL) : []), [gameCtx]);
  const pokemon = useMemo(
    () => (gameCtx && page === 'root' ? searchPool(pool, query, gameCtx) : []),
    [gameCtx, page, pool, query],
  );

  // -------------------------------------------------------------------------------------------
  // Actions
  // -------------------------------------------------------------------------------------------

  const runCommand = (command: PaletteCommand) => {
    if (command.disabled) return;
    if (command.keepOpen) {
      command.run();
      return;
    }
    recordRecent({ kind: 'command', id: command.id });
    onClose();
    // Runs after `onClose()`, so a command that takes focus (rename) can call `onClose(after)`
    // again to replace focus restoration with its own.
    command.run();
  };

  const addPokemon = (entry: PokemonEntry) => {
    if (!team || !gameCtx) return;
    recordRecent({ kind: 'pokemon', id: entry.id });
    onClose();
    const teamActions = bindTeamActions(team.id);
    const member = createMember(entry.id, crypto.randomUUID(), gameCtx);
    if (!teamActions.addMember(member)) {
      toast.warning('Your team is full', {
        description: `${team.name} already has ${MAX_TEAM_SIZE} Pokémon. Remove one to make room for ${entry.displayName}.`,
      });
      return;
    }
    toast.success(`${entry.displayName} joined ${team.name}`, {
      description: `${team.members.length + 1} of ${MAX_TEAM_SIZE} slots filled`,
      action: {
        label: 'Undo',
        onClick: () => {
          teamActions.removeMember(member.uid);
        },
      },
    });
  };

  const searchInBuild = (q: string) => {
    if (!team) return;
    onClose();
    goTo({ to: 'build', teamId: team.id, q });
  };

  // -------------------------------------------------------------------------------------------
  // What is listed
  // -------------------------------------------------------------------------------------------

  const recentRows =
    page === 'root' && query === ''
      ? resolveRecents(recents, commands, switchTargets, gameCtx)
      : [];

  const sections = buildSections({ page, query, commands, switchTargets, pokemon, gameCtx });
  const teamFull = team !== null && team.members.length >= MAX_TEAM_SIZE;
  const selectedPokemon =
    value.startsWith(POKEMON_VALUE_PREFIX) ||
    value.startsWith(`${RECENT_VALUE_PREFIX}${POKEMON_VALUE_PREFIX}`);
  const selectedIsPokemonAction = selectedPokemon || value === SEARCH_IN_BUILD_VALUE;

  const pokemonById = (id: number) => gameCtx?.data.pokemon.get(id);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Backspace' && page !== 'root' && search === '') {
      event.preventDefault();
      onPageChange('root');
      return;
    }
    if (event.key === 'Enter' && event.shiftKey && team && selectedIsPokemonAction) {
      // Shift+Enter: open the builder searching for the row instead of adding it.
      event.preventDefault();
      const id = Number(value.slice(value.lastIndexOf(':') + 1));
      const entry = selectedPokemon ? pokemonById(id) : undefined;
      searchInBuild(entry?.displayName ?? query);
    }
  };

  const placeholder =
    page === 'teams'
      ? 'Search saved teams…'
      : gameCtx
        ? `Add a Pokémon from ${gameCtx.game.name}, or type a command…`
        : 'Type a command or search…';

  const hasResults = recentRows.length > 0 || sections.length > 0;

  return (
    <Command
      label="Command palette"
      shouldFilter={false}
      loop
      value={value}
      onValueChange={setValue}
      onKeyDown={onKeyDown}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex items-center gap-2 border-b border-subtle px-4">
        {page === 'teams' ? (
          <button
            type="button"
            onClick={() => {
              onPageChange('root');
            }}
            className="-ml-1 inline-flex h-6 shrink-0 cursor-pointer items-center gap-0.5 rounded-sm bg-surface-2 pr-2 pl-1 text-xs font-medium text-muted transition-colors duration-120 hover:text-fg"
          >
            <ChevronLeftIcon aria-hidden className="size-3.5" />
            Teams
            <span className="sr-only">, back to all commands</span>
          </button>
        ) : (
          <SearchIcon aria-hidden className="size-4.5 shrink-0 text-faint" />
        )}
        <Command.Input
          value={search}
          onValueChange={setSearch}
          placeholder={placeholder}
          className="h-13 w-full min-w-0 bg-transparent text-md text-fg outline-none placeholder:text-faint"
        />
      </div>

      <Command.List className="min-h-0 flex-1 scroll-py-2 overflow-y-auto overscroll-contain px-2 pb-2">
        {!hasResults && (
          <Command.Empty className="flex flex-col items-center gap-1 px-6 py-12 text-center">
            <EmptyMessage page={page} query={query} gameCtx={gameCtx} />
          </Command.Empty>
        )}

        {recentRows.length > 0 && (
          <Command.Group heading="Recent" className={groupClass}>
            {recentRows.map((row) =>
              row.kind === 'pokemon' && gameCtx ? (
                <PokemonRow
                  key={`p${row.entry.id}`}
                  value={`${RECENT_VALUE_PREFIX}${POKEMON_VALUE_PREFIX}${row.entry.id}`}
                  entry={row.entry}
                  ctx={gameCtx}
                  onSelect={addPokemon}
                />
              ) : row.kind === 'command' ? (
                <CommandRow
                  key={row.command.id}
                  value={`${RECENT_VALUE_PREFIX}${row.command.id}`}
                  command={row.command}
                  onSelect={runCommand}
                />
              ) : null,
            )}
          </Command.Group>
        )}

        {sections.map((section) =>
          section.kind === 'pokemon' ? (
            gameCtx && (
              <Command.Group
                key="pokemon"
                heading={
                  <>
                    <span>Pokémon</span>
                    <span className={cn('tracking-normal normal-case', teamFull && 'text-warning')}>
                      {teamFull ? 'Team full' : `${team?.members.length ?? 0}/${MAX_TEAM_SIZE}`}
                    </span>
                  </>
                }
                className={groupClass}
              >
                {section.entries.map((entry) => (
                  <PokemonRow
                    key={entry.id}
                    value={`${POKEMON_VALUE_PREFIX}${entry.id}`}
                    entry={entry}
                    ctx={gameCtx}
                    onSelect={addPokemon}
                  />
                ))}
                <SearchInBuildRow
                  query={query}
                  onSelect={() => {
                    searchInBuild(query);
                  }}
                />
              </Command.Group>
            )
          ) : (
            <Command.Group
              key={section.group}
              heading={page === 'teams' ? 'Saved teams' : section.group}
              className={groupClass}
            >
              {section.commands.map((command) => (
                <CommandRow key={command.id} command={command} onSelect={runCommand} />
              ))}
            </Command.Group>
          ),
        )}
      </Command.List>

      <footer className="flex items-center gap-4 overflow-hidden border-t border-subtle bg-surface-2/50 px-4 py-2 text-xs text-muted">
        <FooterHint keys={['↑', '↓']}>navigate</FooterHint>
        <FooterHint keys={['↵']}>{selectedPokemon ? 'add to team' : 'select'}</FooterHint>
        {team && selectedIsPokemonAction && (
          <FooterHint keys={['Shift', '↵']}>search in Build</FooterHint>
        )}
        <FooterHint keys={['Esc']}>{page === 'root' ? 'close' : 'back'}</FooterHint>
        {team && (
          <span className="ml-auto hidden min-w-0 truncate text-faint sm:block">
            {team.name}
            {gameCtx && ` · ${gameCtx.game.name}`}
          </span>
        )}
      </footer>
    </Command>
  );
}

function EmptyMessage({
  page,
  query,
  gameCtx,
}: {
  page: PalettePage;
  query: string;
  gameCtx: GameContext | null;
}) {
  if (page === 'teams') {
    return (
      <>
        <p className="text-base font-medium text-fg">No saved team matches “{query}”</p>
        <p className="text-sm text-muted">Press Backspace to go back to all commands.</p>
      </>
    );
  }
  if (gameCtx) {
    return (
      <>
        <p className="text-base font-medium text-fg">
          No Pokémon named “{query}” in {gameCtx.game.name}
        </p>
        <p className="text-sm text-muted">
          Check the spelling, try a dex number, or search for a command like “analyze”.
        </p>
      </>
    );
  }
  return (
    <>
      <p className="text-base font-medium text-fg">No commands match “{query}”</p>
      <p className="text-sm text-muted">Open a team to search its game’s Pokémon here.</p>
    </>
  );
}

type RecentRow =
  | { readonly kind: 'command'; readonly command: PaletteCommand }
  | { readonly kind: 'pokemon'; readonly entry: PokemonEntry };

/** Recents that still apply here: commands available now, Pokémon in this game's pool. */
function resolveRecents(
  recents: readonly Recent[],
  commands: readonly PaletteCommand[],
  switchTargets: readonly PaletteCommand[],
  gameCtx: GameContext | null,
): RecentRow[] {
  return recents.flatMap((recent): RecentRow[] => {
    if (recent.kind === 'pokemon') {
      const entry = gameCtx?.data.pokemon.get(recent.id);
      return entry && gameCtx && isInPool(entry.id, gameCtx) ? [{ kind: 'pokemon', entry }] : [];
    }
    const command = [...commands, ...switchTargets].find((c) => c.id === recent.id);
    return command && !command.disabled ? [{ kind: 'command', command }] : [];
  });
}

/** Groups for the current page and query, best match first when searching. */
function buildSections({
  page,
  query,
  commands,
  switchTargets,
  pokemon,
  gameCtx,
}: {
  page: PalettePage;
  query: string;
  commands: readonly PaletteCommand[];
  switchTargets: readonly PaletteCommand[];
  pokemon: readonly PokemonEntry[];
  gameCtx: GameContext | null;
}): Section[] {
  if (page === 'teams') {
    const matches = rankByQuery(switchTargets, query).map(({ item }) => item);
    return matches.length > 0
      ? [{ kind: 'commands', group: 'Navigate', commands: matches, score: 1 }]
      : [];
  }

  const ranked = rankByQuery(commands, query);
  // Saved teams join the search once there is a query (their full list is one page away).
  const teamMatches =
    query === '' ? [] : rankByQuery(switchTargets, query).slice(0, MAX_TEAM_MATCHES);
  const sections: Section[] = COMMAND_GROUPS.flatMap((group): Section[] => {
    const matches = [...ranked, ...(group === 'Navigate' ? teamMatches : [])]
      .filter(({ item }) => item.group === group)
      .sort((a, b) => b.score - a.score);
    const best = matches[0];
    return best
      ? [{ kind: 'commands', group, commands: matches.map(({ item }) => item), score: best.score }]
      : [];
  });

  const [first] = pokemon;
  if (first && gameCtx) {
    const score = bestScore(pokemonKeywords(first, gameCtx), query);
    sections.push({ kind: 'pokemon', entries: pokemon, score });
  }
  // Stable: equal scores keep the registry's group order.
  return query === '' ? sections : sections.sort((a, b) => b.score - a.score);
}
