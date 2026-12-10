import {
  CommandIcon,
  EllipsisIcon,
  MoonIcon,
  Redo2Icon,
  SearchIcon,
  SunIcon,
  Undo2Icon,
} from 'lucide-react';

import { useTeamHistory } from '@/features/teams';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
  IconButton,
  Kbd,
  setTheme,
  useTheme,
} from '@/ui';

import { openCommandPalette } from './commands';

const isMac = typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform);
const MOD = isMac ? '⌘' : 'Ctrl';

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
          className="ml-1.5 gap-2 pr-1.5 text-muted"
        >
          <SearchIcon aria-hidden />
          <span className="hidden lg:inline">Search</span>
          <span className="inline-flex gap-0.5" aria-hidden>
            <Kbd>{MOD}</Kbd>
            <Kbd>K</Kbd>
          </span>
        </Button>
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconButton
            label="More actions"
            icon={<EllipsisIcon />}
            size="sm"
            tooltipSide="bottom"
            className="sm:hidden"
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem disabled={!canUndo} onSelect={undo}>
            <Undo2Icon aria-hidden />
            Undo
            <DropdownMenuShortcut>{MOD} Z</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem disabled={!canRedo} onSelect={redo}>
            <Redo2Icon aria-hidden />
            Redo
            <DropdownMenuShortcut>{MOD} ⇧ Z</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => {
              setTheme(nextTheme);
            }}
          >
            {theme === 'dark' ? <SunIcon aria-hidden /> : <MoonIcon aria-hidden />}
            {themeLabel}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={openCommandPalette}>
            <CommandIcon aria-hidden />
            Command palette
            <DropdownMenuShortcut>{MOD} K</DropdownMenuShortcut>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
