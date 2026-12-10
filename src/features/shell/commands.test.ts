import { describe, expect, it, vi } from 'vitest';

import { COMMAND_PALETTE_EVENT, isTypingTarget, openCommandPalette } from './commands';

describe('openCommandPalette', () => {
  it('dispatches the sixfold:command-palette window event', () => {
    const listener = vi.fn();
    window.addEventListener(COMMAND_PALETTE_EVENT, listener);
    openCommandPalette();
    window.removeEventListener(COMMAND_PALETTE_EVENT, listener);
    expect(COMMAND_PALETTE_EVENT).toBe('sixfold:command-palette');
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('isTypingTarget', () => {
  const el = <K extends keyof HTMLElementTagNameMap>(
    tag: K,
    attrs: Record<string, string> = {},
  ) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
  };

  it.each([
    ['a text input', el('input'), true],
    ['a search input', el('input', { type: 'search' }), true],
    ['a textarea', el('textarea'), true],
    ['an ARIA textbox', el('div', { role: 'textbox' }), true],
    ['a checkbox', el('input', { type: 'checkbox' }), false],
    ['a button', el('button'), false],
    ['nothing', null, false],
  ])('%s → %s', (_label, target, expected) => {
    expect(isTypingTarget(target)).toBe(expected);
  });
});
