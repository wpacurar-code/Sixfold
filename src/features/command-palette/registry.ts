/**
 * The palette's commands as data. Each descriptor says where it is listed (`group`), when it
 * applies (`when`) and what it does (`run`); every side effect goes through `ctx.actions`, so the
 * registry stays pure and testable without a router or a DOM.
 */
import {
  ActivityIcon,
  ArrowLeftRightIcon,
  DownloadIcon,
  HammerIcon,
  HouseIcon,
  IdCardIcon,
  MonitorIcon,
  MoonIcon,
  PencilIcon,
  PlusIcon,
  Redo2Icon,
  SunIcon,
  Undo2Icon,
  UploadIcon,
  UsersIcon,
  type LucideIcon,
} from 'lucide-react';

import { MAX_TEAM_SIZE, type Team } from '@/domain';
import type { Theme } from '@/ui';

import { EXPORT_SHOWDOWN_EVENT, IMPORT_SHOWDOWN_EVENT, type PaletteEventName } from './events';

export type CommandGroup = 'Navigate' | 'Team' | 'Preferences' | 'Create';

/** Group order on the root page. */
export const COMMAND_GROUPS: readonly CommandGroup[] = [
  'Navigate',
  'Team',
  'Preferences',
  'Create',
];

export type TeamView = 'build' | 'analysis' | 'card';
/** Where the palette was opened. */
export type PaletteView = 'home' | TeamView | 'other';
export type ThemePreference = Theme | 'system';

export type NavTarget =
  { readonly to: 'home' } | { readonly to: TeamView; readonly teamId: string; readonly q?: string };

/** Side effects available to commands, provided by the palette component. */
export interface PaletteActions {
  navigate: (target: NavTarget) => void;
  undo: () => void;
  redo: () => void;
  setTheme: (preference: ThemePreference) => void;
  emit: (event: PaletteEventName) => void;
  focusTeamName: () => void;
  /** Show the saved-teams page of the palette (keeps it open). */
  openTeamSwitcher: () => void;
  newTeam: () => void;
}

export interface PaletteContext {
  readonly view: PaletteView;
  /** The team of the current `/teams/$teamId` route, if any. */
  readonly team: Team | null;
  /** Every saved team, most recently edited first. */
  readonly teams: readonly Team[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly theme: Theme;
  /** A team name field is on screen and can take focus. */
  readonly canFocusTeamName: boolean;
  /** Display name of a game slug. */
  readonly gameName: (slug: string) => string;
  readonly actions: PaletteActions;
}

/** Key names; `Mod` is ⌘ on Apple platforms and Ctrl elsewhere. */
export type ShortcutKey = 'Mod' | 'Shift' | (string & {});

export interface CommandDescriptor {
  readonly id: string;
  readonly label: string | ((ctx: PaletteContext) => string);
  readonly group: CommandGroup;
  readonly icon: LucideIcon;
  /** Extra search terms, matched alongside the label. */
  readonly keywords?: readonly string[];
  /** Displayed only; the shell owns global shortcuts. */
  readonly shortcut?: readonly ShortcutKey[];
  /** Listed only when this returns true (default: always). */
  readonly when?: (ctx: PaletteContext) => boolean;
  /** Listed but not selectable when this returns false (default: enabled). */
  readonly enabled?: (ctx: PaletteContext) => boolean;
  /** Selecting it keeps the palette open (it changes the palette's page instead). */
  readonly keepOpen?: boolean;
  readonly run: (ctx: PaletteContext) => void;
}

/** A command resolved against a context: what the palette renders and runs. */
export interface PaletteCommand {
  readonly id: string;
  readonly label: string;
  readonly group: CommandGroup;
  readonly icon: LucideIcon;
  readonly keywords: readonly string[];
  readonly shortcut: readonly ShortcutKey[];
  /** Secondary text on the right of the row. */
  readonly hint?: string;
  readonly disabled: boolean;
  readonly keepOpen: boolean;
  readonly run: () => void;
}

const inTeam = (ctx: PaletteContext): ctx is PaletteContext & { team: Team } => ctx.team !== null;

function teamView(view: TeamView, label: string, icon: LucideIcon, keywords: readonly string[]) {
  return {
    id: `nav.${view}`,
    label,
    group: 'Navigate',
    icon,
    keywords,
    when: (ctx) => inTeam(ctx) && ctx.view !== view,
    run: (ctx) => {
      if (inTeam(ctx)) ctx.actions.navigate({ to: view, teamId: ctx.team.id });
    },
  } satisfies CommandDescriptor;
}

export const COMMANDS: readonly CommandDescriptor[] = [
  // Navigate
  {
    id: 'nav.home',
    label: 'Home',
    group: 'Navigate',
    icon: HouseIcon,
    keywords: ['your teams', 'saved teams', 'start'],
    when: (ctx) => ctx.view !== 'home',
    run: (ctx) => {
      ctx.actions.navigate({ to: 'home' });
    },
  },
  teamView('build', 'Build', HammerIcon, ['pokedex', 'pool', 'add pokemon', 'builder']),
  teamView('analysis', 'Analyze', ActivityIcon, ['analysis', 'coverage', 'weaknesses', 'matchups']),
  teamView('card', 'Card', IdCardIcon, ['share', 'image', 'png', 'team card']),
  {
    id: 'nav.switch-team',
    label: 'Switch team…',
    group: 'Navigate',
    icon: ArrowLeftRightIcon,
    keywords: ['open team', 'saved teams', 'go to team'],
    when: (ctx) => otherTeams(ctx).length > 0,
    keepOpen: true,
    run: (ctx) => {
      ctx.actions.openTeamSwitcher();
    },
  },

  // Team
  {
    id: 'team.rename',
    label: 'Rename team',
    group: 'Team',
    icon: PencilIcon,
    keywords: ['team name', 'title'],
    when: (ctx) => inTeam(ctx) && ctx.canFocusTeamName,
    run: (ctx) => {
      ctx.actions.focusTeamName();
    },
  },
  {
    id: 'team.undo',
    label: 'Undo',
    group: 'Team',
    icon: Undo2Icon,
    keywords: ['revert', 'back'],
    shortcut: ['Mod', 'Z'],
    when: inTeam,
    enabled: (ctx) => ctx.canUndo,
    run: (ctx) => {
      ctx.actions.undo();
    },
  },
  {
    id: 'team.redo',
    label: 'Redo',
    group: 'Team',
    icon: Redo2Icon,
    keywords: ['again', 'forward'],
    shortcut: ['Mod', 'Shift', 'Z'],
    when: inTeam,
    enabled: (ctx) => ctx.canRedo,
    run: (ctx) => {
      ctx.actions.redo();
    },
  },
  {
    id: 'team.import-showdown',
    label: 'Import from Showdown…',
    group: 'Team',
    icon: DownloadIcon,
    keywords: ['paste', 'pokepaste', 'showdown text'],
    when: inTeam,
    run: (ctx) => {
      ctx.actions.emit(IMPORT_SHOWDOWN_EVENT);
    },
  },
  {
    id: 'team.export-showdown',
    label: 'Export to Showdown…',
    group: 'Team',
    icon: UploadIcon,
    keywords: ['copy', 'pokepaste', 'showdown text'],
    when: inTeam,
    enabled: (ctx) => (ctx.team?.members.length ?? 0) > 0,
    run: (ctx) => {
      ctx.actions.emit(EXPORT_SHOWDOWN_EVENT);
    },
  },

  // Preferences
  {
    id: 'pref.toggle-theme',
    label: (ctx) => `Switch to ${ctx.theme === 'dark' ? 'light' : 'dark'} theme`,
    group: 'Preferences',
    icon: MoonIcon,
    keywords: ['toggle theme', 'dark mode', 'light mode', 'appearance', 'colors'],
    run: (ctx) => {
      ctx.actions.setTheme(ctx.theme === 'dark' ? 'light' : 'dark');
    },
  },
  {
    id: 'pref.system-theme',
    label: 'Use system theme',
    group: 'Preferences',
    icon: MonitorIcon,
    keywords: ['theme', 'auto', 'os', 'appearance', 'dark mode', 'light mode'],
    run: (ctx) => {
      ctx.actions.setTheme('system');
    },
  },

  // Create
  {
    id: 'create.team',
    label: 'New team…',
    group: 'Create',
    icon: PlusIcon,
    keywords: ['create team', 'add team', 'start over'],
    run: (ctx) => {
      ctx.actions.newTeam();
    },
  },
];

/** The light/dark toggle shows the icon of the theme it switches to. */
const iconFor = (descriptor: CommandDescriptor, ctx: PaletteContext): LucideIcon =>
  descriptor.id === 'pref.toggle-theme' && ctx.theme === 'dark' ? SunIcon : descriptor.icon;

function resolve(descriptor: CommandDescriptor, ctx: PaletteContext): PaletteCommand {
  return {
    id: descriptor.id,
    label: typeof descriptor.label === 'string' ? descriptor.label : descriptor.label(ctx),
    group: descriptor.group,
    icon: iconFor(descriptor, ctx),
    keywords: descriptor.keywords ?? [],
    shortcut: descriptor.shortcut ?? [],
    disabled: !(descriptor.enabled?.(ctx) ?? true),
    keepOpen: descriptor.keepOpen ?? false,
    run: () => {
      descriptor.run(ctx);
    },
  };
}

/** Commands that apply in `ctx`, in registry order. */
export function availableCommands(
  ctx: PaletteContext,
  registry: readonly CommandDescriptor[] = COMMANDS,
): PaletteCommand[] {
  return registry.filter((c) => c.when?.(ctx) ?? true).map((c) => resolve(c, ctx));
}

/** Saved teams other than the current one. */
function otherTeams(ctx: PaletteContext): readonly Team[] {
  return ctx.teams.filter((team) => team.id !== ctx.team?.id);
}

export const TEAM_COMMAND_PREFIX = 'team.open:';

/** One "open its builder" command per saved team other than the current one. */
export function teamSwitchCommands(ctx: PaletteContext): PaletteCommand[] {
  return otherTeams(ctx).map((team) => ({
    id: `${TEAM_COMMAND_PREFIX}${team.id}`,
    label: team.name,
    group: 'Navigate',
    icon: UsersIcon,
    // Not "switch team": that phrase should find the switcher, not every saved team.
    keywords: [ctx.gameName(team.game)],
    shortcut: [],
    hint: `${ctx.gameName(team.game)} · ${team.members.length}/${MAX_TEAM_SIZE}`,
    disabled: false,
    keepOpen: false,
    run: () => {
      ctx.actions.navigate({ to: 'build', teamId: team.id });
    },
  }));
}

/** The view a pathname shows, for hiding "go to where you already are". */
export function viewOf(pathname: string): PaletteView {
  if (pathname === '/' || pathname === '') return 'home';
  const match = /^\/teams\/[^/]+\/(build|analysis|card)\/?$/.exec(pathname);
  const view = match?.[1];
  return view === 'build' || view === 'analysis' || view === 'card' ? view : 'other';
}
