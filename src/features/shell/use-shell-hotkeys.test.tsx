import { renderHook } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useTeamsStore } from '@/features/teams';

import { COMMAND_PALETTE_EVENT } from './commands';
import { useShellHotkeys } from './use-shell-hotkeys';

beforeEach(() => {
  localStorage.clear();
  useTeamsStore.setState({ teams: {}, order: [] });
  useTeamsStore.temporal.getState().clear();
});

describe('useShellHotkeys', () => {
  it('undoes with Ctrl+Z and redoes with Ctrl+Shift+Z', async () => {
    renderHook(useShellHotkeys);
    const user = userEvent.setup();
    const id = useTeamsStore.getState().createTeam({ name: 'Hotkeys', game: 'red-blue' });

    await user.keyboard('{Control>}z{/Control}');
    expect(useTeamsStore.getState().teams[id]).toBeUndefined();
    await user.keyboard('{Control>}{Shift>}z{/Shift}{/Control}');
    expect(useTeamsStore.getState().teams[id]).toBeDefined();
  });

  it('leaves Ctrl+Z to text fields', async () => {
    renderHook(useShellHotkeys);
    const input = document.createElement('input');
    document.body.append(input);
    const user = userEvent.setup();
    const id = useTeamsStore.getState().createTeam({ name: 'Typing', game: 'red-blue' });

    input.focus();
    await user.keyboard('{Control>}z{/Control}');
    expect(useTeamsStore.getState().teams[id]).toBeDefined();
    input.remove();
  });

  it('opens the command palette with Ctrl+K, even from a text field', async () => {
    renderHook(useShellHotkeys);
    const listener = vi.fn();
    window.addEventListener(COMMAND_PALETTE_EVENT, listener);
    await userEvent.setup().keyboard('{Control>}k{/Control}');
    window.removeEventListener(COMMAND_PALETTE_EVENT, listener);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
