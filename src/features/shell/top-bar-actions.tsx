import { EllipsisIcon, MoonIcon, Redo2Icon, SearchIcon, SunIcon, Undo2Icon } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';

import { useTeamHistory } from '@/features/teams';
import { whenIdle } from '@/lib/idle';
import { Button, IconButton, Kbd, setTheme, useTheme } from '@/ui';

import { MOD_KEY as MOD, openCommandPalette } from './commands';

const MoreActionsMenu = lazy(() =>
  import('./more-actions-menu').then((module) => ({ default: module.MoreActionsMenu })),
);

/** Below Tailwind's `sm` breakpoint, where the More actions menu is shown. */
const SMALL_SCREEN = '(max-width: 39.99rem)';

function isSmallScreen(): boolean {
  // Not every environment implements matchMedia (jsdom, in tests).
  return typeof window.matchMedia === 'function' && window.matchMedia(SMALL_SCREEN).matches;
}

function Shortcut({ keys }: { keys: readonly string[] }) {
  return (
    <span className="inline-flex gap-0.5">
      {keys.map((key) => (
        <Kbd key={key} className="border-transparent bg-bg/20 text-bg shadow-none">
          {key}
        </Kbd>
      ))}
    </span>
  );
}

/** Undo, redo, theme and the command palette. Collapses into one menu on small screens. */
export function TopBarActions() {
  const { canUndo, canRedo, undo, redo } = useTeamHistory();
  const theme = useTheme();
  const nextTheme = theme === 'dark' ? 'light' : 'dark';
  const themeLabel = `Switch to ${nextTheme} theme`;

  return (
    <>
      <div className="hidden items-center gap-0.5 sm:flex">
        <IconButton
          label="Undo"
          icon={<Undo2Icon />}
          size="sm"
          tooltipSide="bottom"
          shortcut={<Shortcut keys={[MOD, 'Z']} />}
          disabled={!canUndo}
          onClick={undo}
        />
        <IconButton
          label="Redo"
          icon={<Redo2Icon />}
          size="sm"
          tooltipSide="bottom"
          shortcut={<Shortcut keys={[MOD, 'Shift', 'Z']} />}
          disabled={!canRedo}
          onClick={redo}
        />
        <IconButton
          label={themeLabel}
          icon={theme === 'dark' ? <SunIcon /> : <MoonIcon />}
          size="sm"
          tooltipSide="bottom"
          onClick={() => {
            setTheme(nextTheme);
          }}
        />
        <Button
          variant="outline"
          size="sm"
          aria-label="Open command palette"
          aria-keyshortcuts="Control+K Meta+K"
          onClick={openCommandPalette}
          className="ml-1.5 gap-2 text-muted lg:pr-1.5"
        >
          <SearchIcon aria-hidden />
          <span className="hidden lg:inline">Search</span>
          <span className="hidden gap-0.5 lg:inline-flex" aria-hidden>
            <Kbd>{MOD}</Kbd>
            <Kbd>K</Kbd>
          </span>
        </Button>
      </div>

      <MoreActions />
    </>
  );
}

/**
 * Small screens: undo, redo, theme and the palette in one menu. The menu code loads when the
 * browser is idle (on small screens, where the menu shows); until then an identical trigger stands
 * in, and a click on it loads the menu and opens it.
 */
function MoreActions() {
  const [load, setLoad] = useState(false);
  const [openOnLoad, setOpenOnLoad] = useState(false);
  useEffect(() => {
    if (load || !isSmallScreen()) return;
    return whenIdle(() => {
      setLoad(true);
    });
  }, [load]);

  const placeholder = (
    <IconButton
      label="More actions"
      icon={<EllipsisIcon />}
      size="sm"
      tooltipSide="bottom"
      className="sm:hidden"
      aria-haspopup="menu"
      onClick={() => {
        setOpenOnLoad(true);
        setLoad(true);
      }}
    />
  );
  if (!load) return placeholder;
  return (
    <Suspense fallback={placeholder}>
      <MoreActionsMenu defaultOpen={openOnLoad} />
    </Suspense>
  );
}
