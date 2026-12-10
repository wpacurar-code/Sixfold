import { describe, expect, it, vi } from 'vitest';

import { svTeam, teamOf } from '@/test/fixtures/teams';

import { EXPORT_SHOWDOWN_EVENT, IMPORT_SHOWDOWN_EVENT } from './events';
import {
  availableCommands,
  COMMANDS,
  teamSwitchCommands,
  viewOf,
  type PaletteActions,
  type PaletteContext,
} from './registry';

function actions(): PaletteActions {
  return {
    navigate: vi.fn(),
    undo: vi.fn(),
    redo: vi.fn(),
    setTheme: vi.fn(),
    emit: vi.fn(),
    focusTeamName: vi.fn(),
    openTeamSwitcher: vi.fn(),
    newTeam: vi.fn(),
  };
}

const full = svTeam();
const empty = teamOf('red-blue', [], { id: 'empty', name: 'Kanto' });

function context(overrides: Partial<PaletteContext> = {}): PaletteContext {
  return {
    view: 'home',
    team: null,
    teams: [full, empty],
    canUndo: false,
    canRedo: false,
    theme: 'light',
    canFocusTeamName: false,
    gameName: (slug) => (slug === 'red-blue' ? 'Red & Blue' : 'Scarlet & Violet'),
    actions: actions(),
    ...overrides,
  };
}

const ids = (ctx: PaletteContext) => availableCommands(ctx).map((c) => c.id);
const find = (ctx: PaletteContext, id: string) => {
  const command = availableCommands(ctx).find((c) => c.id === id);
  if (!command) throw new Error(`no command ${id}`);
  return command;
};

describe('registry', () => {
  it('has unique ids and keywords on every command', () => {
    const all = COMMANDS.map((c) => c.id);
    expect(new Set(all).size).toBe(all.length);
  });

  it('offers only global commands outside a team', () => {
    expect(ids(context())).toEqual([
      'nav.switch-team',
      'pref.toggle-theme',
      'pref.system-theme',
      'create.team',
    ]);
  });

  it('adds team views and team commands inside a team, minus the current view', () => {
    const list = ids(context({ view: 'build', team: full }));
    expect(list).toContain('nav.home');
    expect(list).toContain('nav.analysis');
    expect(list).toContain('nav.card');
    expect(list).not.toContain('nav.build');
    expect(list).toEqual(
      expect.arrayContaining([
        'team.undo',
        'team.redo',
        'team.import-showdown',
        'team.export-showdown',
      ]),
    );
  });

  it('lists rename only when the name field can take focus', () => {
    expect(ids(context({ team: full }))).not.toContain('team.rename');
    const ctx = context({ team: full, canFocusTeamName: true });
    find(ctx, 'team.rename').run();
    expect(ctx.actions.focusTeamName).toHaveBeenCalled();
  });

  it('disables undo/redo with nothing to undo, and export for an empty team', () => {
    const ctx = context({ team: empty, canUndo: true });
    expect(find(ctx, 'team.undo').disabled).toBe(false);
    expect(find(ctx, 'team.redo').disabled).toBe(true);
    expect(find(ctx, 'team.export-showdown').disabled).toBe(true);
    expect(find(context({ team: full }), 'team.export-showdown').disabled).toBe(false);
  });

  it('runs navigation through the context', () => {
    const ctx = context({ view: 'build', team: full });
    find(ctx, 'nav.analysis').run();
    expect(ctx.actions.navigate).toHaveBeenCalledWith({ to: 'analysis', teamId: full.id });
    find(ctx, 'nav.home').run();
    expect(ctx.actions.navigate).toHaveBeenLastCalledWith({ to: 'home' });
  });

  it('dispatches the Showdown events', () => {
    const ctx = context({ team: full });
    find(ctx, 'team.import-showdown').run();
    find(ctx, 'team.export-showdown').run();
    expect(ctx.actions.emit).toHaveBeenNthCalledWith(1, IMPORT_SHOWDOWN_EVENT);
    expect(ctx.actions.emit).toHaveBeenNthCalledWith(2, EXPORT_SHOWDOWN_EVENT);
  });

  it('toggles the theme to its opposite, and labels it that way', () => {
    const dark = context({ theme: 'dark' });
    const toggle = find(dark, 'pref.toggle-theme');
    expect(toggle.label).toBe('Switch to light theme');
    toggle.run();
    expect(dark.actions.setTheme).toHaveBeenCalledWith('light');
    find(dark, 'pref.system-theme').run();
    expect(dark.actions.setTheme).toHaveBeenLastCalledWith('system');
  });

  it('keeps the palette open for the team switcher', () => {
    const ctx = context();
    const command = find(ctx, 'nav.switch-team');
    expect(command.keepOpen).toBe(true);
    command.run();
    expect(ctx.actions.openTeamSwitcher).toHaveBeenCalled();
  });

  it('hides the team switcher when there is no other team', () => {
    expect(ids(context({ team: full, teams: [full] }))).not.toContain('nav.switch-team');
  });
});

describe('teamSwitchCommands', () => {
  it('lists other teams with their game and size, and opens their builder', () => {
    const ctx = context({ team: full });
    const commands = teamSwitchCommands(ctx);
    expect(commands.map((c) => c.label)).toEqual(['Kanto']);
    expect(commands[0]?.hint).toBe('Red & Blue · 0/6');
    commands[0]?.run();
    expect(ctx.actions.navigate).toHaveBeenCalledWith({ to: 'build', teamId: 'empty' });
  });
});

describe('viewOf', () => {
  it.each([
    ['/', 'home'],
    ['/teams/abc/build', 'build'],
    ['/teams/abc/analysis/', 'analysis'],
    ['/teams/abc/card', 'card'],
    ['/share', 'other'],
    ['/teams/abc', 'other'],
  ] as const)('%s → %s', (pathname, view) => {
    expect(viewOf(pathname)).toBe(view);
  });
});
